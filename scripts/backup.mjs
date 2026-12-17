import { spawn, execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import {
  access,
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  stat,
  writeFile,
} from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const environments = new Set(["development", "staging", "production"]);

export function backupFolderName(date, id) {
  const pad = (value) => String(value).padStart(2, "0");
  return (
    [
      pad(date.getUTCDate()),
      pad(date.getUTCMonth() + 1),
      date.getUTCFullYear(),
    ].join("-") +
    "_" +
    [
      pad(date.getUTCHours()),
      pad(date.getUTCMinutes()),
      pad(date.getUTCSeconds()),
    ].join("-") +
    "_" +
    id
  );
}

export function resolveHostPath(value, label) {
  if (!value || !value.trim()) {
    throw new Error(
      label + " precisa estar definido no arquivo .env do ambiente.",
    );
  }
  const result = isAbsolute(value)
    ? resolve(value)
    : resolve(repositoryRoot, value);
  if (result === resolve(repositoryRoot) && label === "BACKUP_DIR") {
    throw new Error(
      "BACKUP_DIR deve apontar para um diretório, não para a raiz do repositório.",
    );
  }
  return result;
}

function contains(parent, candidate) {
  const path = relative(parent, candidate);
  return (
    path === "" ||
    (path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path))
  );
}

export function validateDirectories(backupDir, uploadsDir) {
  if (
    uploadsDir &&
    (contains(backupDir, uploadsDir) || contains(uploadsDir, backupDir))
  ) {
    throw new Error("BACKUP_DIR e UPLOADS_DIR não podem conter um ao outro.");
  }
}

export async function digestFile(file) {
  const hash = createHash("sha256");
  let sizeBytes = 0;
  for await (const chunk of createReadStream(file)) {
    hash.update(chunk);
    sizeBytes += chunk.length;
  }
  return { sha256: hash.digest("hex"), sizeBytes };
}

export async function summarizeUploads(source, destination) {
  const hash = createHash("sha256");
  let fileCount = 0;
  let sizeBytes = 0;

  async function walk(currentSource, currentDestination, prefix) {
    const directory = await lstat(currentSource);
    if (!directory.isDirectory() || directory.isSymbolicLink()) {
      throw new Error("UPLOADS_DIR deve ser um diretório real, sem symlinks.");
    }
    if (currentDestination)
      await mkdir(currentDestination, { recursive: true });

    const entries = (
      await readdir(currentSource, { withFileTypes: true })
    ).sort((a, b) => a.name.localeCompare(b.name, "en"));
    for (const entry of entries) {
      const sourceFile = join(currentSource, entry.name);
      const relativeFile = prefix ? prefix + "/" + entry.name : entry.name;
      const details = await lstat(sourceFile);
      if (details.isSymbolicLink()) {
        throw new Error("Symlink em uploads não é suportado: " + relativeFile);
      }
      if (details.isDirectory()) {
        hash.update("D\0" + relativeFile + "\n");
        await walk(
          sourceFile,
          currentDestination ? join(currentDestination, entry.name) : null,
          relativeFile,
        );
        continue;
      }
      if (!details.isFile()) {
        throw new Error(
          "Tipo de arquivo não suportado em uploads: " + relativeFile,
        );
      }
      const fileToHash = currentDestination
        ? join(currentDestination, entry.name)
        : sourceFile;
      if (currentDestination) {
        await copyFile(sourceFile, fileToHash, constants.COPYFILE_EXCL);
        const after = await stat(sourceFile);
        if (details.size !== after.size || details.mtimeMs !== after.mtimeMs) {
          throw new Error("Upload alterado durante a cópia: " + relativeFile);
        }
      }
      const digest = await digestFile(fileToHash);
      hash.update(
        "F\0" +
          relativeFile +
          "\0" +
          digest.sizeBytes +
          "\0" +
          digest.sha256 +
          "\n",
      );
      fileCount += 1;
      sizeBytes += digest.sizeBytes;
    }
  }

  await walk(source, destination, "");
  return { sha256: hash.digest("hex"), fileCount, sizeBytes };
}

export async function runBinaryProcess(command, args, file, direction) {
  const child = spawn(command, args, {
    cwd: repositoryRoot,
    stdio: [
      direction === "input" ? "pipe" : "ignore",
      direction === "output" ? "pipe" : "ignore",
      "pipe",
    ],
    windowsHide: true,
  });
  let errorText = "";
  child.stderr.on("data", (data) => {
    errorText = (errorText + data.toString()).slice(-4000);
  });
  const finished = new Promise((fulfill, reject) => {
    child.once("error", reject);
    child.once("close", (code) =>
      code === 0
        ? fulfill()
        : reject(
            new Error(
              "Processo de banco falhou (código " +
                code +
                "): " +
                errorText.trim(),
            ),
          ),
    );
  });
  try {
    await Promise.all([
      direction === "output"
        ? pipeline(child.stdout, createWriteStream(file, { flags: "wx" }))
        : pipeline(createReadStream(file), child.stdin),
      finished,
    ]);
  } catch (error) {
    child.kill();
    throw error;
  }
}

function gitValue(args) {
  try {
    return execFileSync("git", args, {
      cwd: repositoryRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function parseArgs(args) {
  const [action, ...rest] = args;
  if (!["backup", "restore", "verify"].includes(action)) {
    throw new Error("Use backup, restore ou verify.");
  }
  const options = { action };
  for (let index = 0; index < rest.length; index += 2) {
    const flag = rest[index];
    const value = rest[index + 1];
    if (!value || !["--env", "--from", "--confirm"].includes(flag)) {
      throw new Error("Argumento inválido: " + flag);
    }
    options[flag.slice(2)] = value;
  }
  if (action !== "verify" && !environments.has(options.env)) {
    throw new Error("--env deve ser development, staging ou production.");
  }
  if (action !== "backup" && !options.from) {
    throw new Error("--from deve apontar para a pasta do backup.");
  }
  if (action === "restore" && options.confirm !== options.env) {
    throw new Error(
      "Confirme o ambiente de destino com --confirm " + options.env + ".",
    );
  }
  return options;
}

async function environment(options) {
  const envFile = join(repositoryRoot, ".env." + options.env);
  await access(envFile);
  if (process.env.APP_ENV !== options.env) {
    throw new Error(
      "APP_ENV não corresponde ao ambiente solicitado: " + options.env,
    );
  }
  for (const key of ["POSTGRES_USER", "POSTGRES_DB", "COMPOSE_PROJECT_NAME"]) {
    if (!process.env[key]) throw new Error(key + " não está definido.");
  }
  const backupDir = resolveHostPath(process.env.BACKUP_DIR, "BACKUP_DIR");
  const uploadsDir = process.env.UPLOADS_DIR
    ? resolveHostPath(process.env.UPLOADS_DIR, "UPLOADS_DIR")
    : null;
  validateDirectories(backupDir, uploadsDir);
  const compose = [
    "compose",
    "--env-file",
    envFile,
    "-f",
    join(repositoryRoot, "compose.yaml"),
    "-f",
    join(repositoryRoot, "compose." + options.env + ".yaml"),
    "exec",
    "-T",
    "db",
  ];
  return { backupDir, uploadsDir, compose };
}

async function readAndVerify(folder) {
  const manifest = JSON.parse(
    await readFile(join(folder, "manifest.json"), "utf8"),
  );
  if (
    manifest.formatVersion !== 1 ||
    manifest.status !== "complete" ||
    typeof manifest.id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
      manifest.id,
    ) ||
    !manifest.database ||
    !/^[a-f0-9]{64}$/.test(manifest.database.sha256)
  ) {
    throw new Error("Manifesto de backup inválido ou incompleto.");
  }
  const database = await digestFile(join(folder, "database.dump"));
  if (
    database.sha256 !== manifest.database.sha256 ||
    database.sizeBytes !== manifest.database.sizeBytes
  ) {
    throw new Error("Checksum ou tamanho do dump não confere.");
  }
  if (manifest.uploads) {
    const uploads = await summarizeUploads(join(folder, "uploads"));
    if (
      uploads.sha256 !== manifest.uploads.sha256 ||
      uploads.fileCount !== manifest.uploads.fileCount ||
      uploads.sizeBytes !== manifest.uploads.sizeBytes
    ) {
      throw new Error("Checksum ou tamanho dos uploads não confere.");
    }
  }
  return manifest;
}

async function backup(options) {
  const config = await environment(options);
  const id = randomUUID();
  const createdAt = new Date();
  const name = backupFolderName(createdAt, id);
  const pending = join(config.backupDir, name + ".partial");
  const completed = join(config.backupDir, name);
  const gitCommit = gitValue(["rev-parse", "HEAD"]);
  const gitStatus = gitValue(["status", "--porcelain"]);
  await mkdir(config.backupDir, { recursive: true });
  await mkdir(pending);

  const databaseFile = join(pending, "database.dump");
  const manifest = {
    formatVersion: 1,
    status: "complete",
    id,
    createdAt: createdAt.toISOString(),
    environment: options.env,
    composeProject: process.env.COMPOSE_PROJECT_NAME,
    databaseName: process.env.POSTGRES_DB,
    gitCommit,
    gitDirty: gitStatus === null ? null : gitStatus.length > 0,
    appVersion: process.env.APP_VERSION ?? null,
    imageTag: process.env.IMAGE_TAG ?? null,
    database: null,
    uploads: null,
  };
  try {
    await runBinaryProcess(
      "docker",
      config.compose.concat([
        "pg_dump",
        "-U",
        process.env.POSTGRES_USER,
        "-d",
        process.env.POSTGRES_DB,
        "-Fc",
      ]),
      databaseFile,
      "output",
    );
    manifest.database = await digestFile(databaseFile);
    if (config.uploadsDir) {
      manifest.uploads = await summarizeUploads(
        config.uploadsDir,
        join(pending, "uploads"),
      );
    }
    await writeFile(
      join(pending, "manifest.json"),
      JSON.stringify(manifest, null, 2) + "\n",
      {
        flag: "wx",
      },
    );
    await rename(pending, completed);
  } catch (error) {
    throw new Error(
      "Backup incompleto em " +
        pending +
        ". Nenhum conjunto final foi publicado. " +
        error.message,
    );
  }
  console.log("Backup concluído: " + completed);
}

async function restore(options) {
  const config = await environment(options);
  const folder = resolveHostPath(options.from, "--from");
  const manifest = await readAndVerify(folder);
  if (
    manifest.environment !== options.env ||
    manifest.composeProject !== process.env.COMPOSE_PROJECT_NAME ||
    manifest.databaseName !== process.env.POSTGRES_DB
  ) {
    throw new Error(
      "O backup não corresponde ao ambiente, projeto e banco de destino.",
    );
  }
  if (Boolean(manifest.uploads) !== Boolean(config.uploadsDir)) {
    throw new Error(
      "A configuração de UPLOADS_DIR não corresponde aos componentes do backup.",
    );
  }
  let stagedUploads = null;
  let previousUploads = null;
  let existingUploads = false;
  if (manifest.uploads) {
    stagedUploads = config.uploadsDir + ".restore-" + manifest.id;
    previousUploads = config.uploadsDir + ".before-restore-" + manifest.id;
    try {
      const details = await lstat(config.uploadsDir);
      if (!details.isDirectory() || details.isSymbolicLink()) {
        throw new Error(
          "UPLOADS_DIR de destino precisa ser um diretório real.",
        );
      }
      existingUploads = true;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    try {
      await lstat(previousUploads);
      throw new Error("Já existe uma cópia anterior dos uploads com este ID.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await mkdir(dirname(stagedUploads), { recursive: true });
    const staged = await summarizeUploads(
      join(folder, "uploads"),
      stagedUploads,
    );
    if (
      staged.sha256 !== manifest.uploads.sha256 ||
      staged.fileCount !== manifest.uploads.fileCount ||
      staged.sizeBytes !== manifest.uploads.sizeBytes
    ) {
      throw new Error("Uploads alterados durante a preparação da restauração.");
    }
  }

  await runBinaryProcess(
    "docker",
    config.compose.concat([
      "pg_restore",
      "--clean",
      "--if-exists",
      "--single-transaction",
      "--exit-on-error",
      "--no-owner",
      "--no-acl",
      "-U",
      process.env.POSTGRES_USER,
      "-d",
      process.env.POSTGRES_DB,
    ]),
    join(folder, "database.dump"),
    "input",
  );

  if (stagedUploads) {
    if (existingUploads) await rename(config.uploadsDir, previousUploads);
    await rename(stagedUploads, config.uploadsDir);
    if (existingUploads)
      console.log("Uploads anteriores preservados em: " + previousUploads);
  }
  console.log("Restauração concluída a partir de: " + folder);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.action === "verify") {
    const folder = resolveHostPath(options.from, "--from");
    await readAndVerify(folder);
    console.log("Checksums conferidos: " + folder);
  } else if (options.action === "backup") {
    await backup(options);
  } else {
    await restore(options);
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
