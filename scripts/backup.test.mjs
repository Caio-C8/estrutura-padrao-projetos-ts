import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import {
  backupFolderName,
  digestFile,
  runBinaryProcess,
  summarizeUploads,
  validateDirectories,
} from "./backup.mjs";

test("nome usa UTC e identificador único", () => {
  assert.equal(
    backupFolderName(new Date("2026-12-15T03:04:05.000Z"), "abc"),
    "15-12-2026_03-04-05_abc",
  );
});

test("recusa diretórios de backup e uploads sobrepostos", () => {
  assert.throws(() =>
    validateDirectories("/project/backups", "/project/backups/uploads"),
  );
  assert.throws(() =>
    validateDirectories("/project/uploads/backups", "/project/uploads"),
  );
});

test("transfere dados binários sem conversão de texto", async () => {
  const folder = await mkdtemp(join(tmpdir(), "backup-stream-"));
  try {
    const file = join(folder, "database.dump");
    const payload = Buffer.from([0, 255, 13, 10, 128, 1]);
    await runBinaryProcess(
      process.execPath,
      ["-e", "process.stdout.write(Buffer.from([0,255,13,10,128,1]))"],
      file,
      "output",
    );
    assert.deepEqual(await readFile(file), payload);
    assert.deepEqual(await digestFile(file), {
      sha256: createHash("sha256").update(payload).digest("hex"),
      sizeBytes: payload.length,
    });
    await runBinaryProcess(
      process.execPath,
      [
        "-e",
        "let x=[];process.stdin.on('data',d=>x.push(d));process.stdin.on('end',()=>{if(!Buffer.concat(x).equals(Buffer.from([0,255,13,10,128,1])))process.exitCode=1})",
      ],
      file,
      "input",
    );
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("cópia de uploads detecta alterações e manifesto inválido", async () => {
  const folder = await mkdtemp(join(tmpdir(), "backup-verify-"));
  try {
    const source = join(folder, "source");
    const backup = join(folder, "backup");
    await mkdir(join(source, "nested"), { recursive: true });
    await mkdir(backup);
    await writeFile(
      join(source, "nested", "file.bin"),
      Buffer.from([0, 255, 1]),
    );
    const uploads = await summarizeUploads(source, join(backup, "uploads"));
    assert.deepEqual(uploads, await summarizeUploads(join(backup, "uploads")));
    const database = join(backup, "database.dump");
    await writeFile(database, "database contents");
    await writeFile(
      join(backup, "manifest.json"),
      JSON.stringify({
        formatVersion: 1,
        status: "complete",
        id: "12345678-1234-1234-1234-123456789abc",
        database: await digestFile(database),
        uploads,
      }),
    );
    const script = join(import.meta.dirname, "backup.mjs");
    const verify = () =>
      spawnSync(process.execPath, [script, "verify", "--from", backup]);
    assert.equal(verify().status, 0);
    await writeFile(join(backup, "uploads", "nested", "file.bin"), "changed");
    assert.equal(verify().status, 1);
    await writeFile(
      join(backup, "uploads", "nested", "file.bin"),
      Buffer.from([0, 255, 1]),
    );
    assert.equal(verify().status, 0);
    const manifestPath = join(backup, "manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.id = "../../outside";
    await writeFile(manifestPath, JSON.stringify(manifest));
    assert.equal(verify().status, 1);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
