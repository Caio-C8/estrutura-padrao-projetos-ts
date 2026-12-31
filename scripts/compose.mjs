import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const environments = ["development", "staging", "production"];
const [environment, ...args] = process.argv.slice(2);

function compose(name, command, example = false) {
  const envFile = `.env.${name}${example ? ".example" : ""}`;
  const values = parseEnv(readFileSync(envFile, "utf8"));
  const env = { ...process.env };
  if (example) {
    // O ambiente do CI pode definir APP_ENV, NODE_ENV e outras variáveis.
    for (const key of Object.keys(values)) delete env[key];
  }
  if ((env.APP_ENV ?? values.APP_ENV) !== name || values.APP_ENV !== name) {
    throw new Error(`APP_ENV precisa corresponder a ${name}.`);
  }
  if (!example && !values.COMPOSE_PROJECT_NAME?.trim()) {
    throw new Error(`Defina COMPOSE_PROJECT_NAME em ${envFile}.`);
  }
  if (
    env.COMPOSE_PROJECT_NAME &&
    env.COMPOSE_PROJECT_NAME !== values.COMPOSE_PROJECT_NAME
  ) {
    throw new Error(`COMPOSE_PROJECT_NAME do shell diverge de ${envFile}.`);
  }

  const capture = command[0] === "config" && command.includes("--format");
  return execFileSync(
    "docker",
    [
      "compose",
      "--env-file",
      envFile,
      "-f",
      "compose.yaml",
      "-f",
      `compose.${name}.yaml`,
      ...command,
    ],
    {
      env,
      encoding: "utf8",
      stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    },
  );
}

async function checkHealth(name) {
  const config = JSON.parse(compose(name, ["config", "--format", "json"]));
  for (const service of ["api", "web"]) {
    const { published, host_ip } = config.services[service].ports[0];
    const host = !host_ip || host_ip === "0.0.0.0" ? "127.0.0.1" : host_ip;
    const url = `http://${host}:${published}/api/health`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    if (!response.ok)
      throw new Error(`${service} respondeu HTTP ${response.status}.`);
    console.log(`${service} ${url} HTTP ${response.status}`);
  }
}

try {
  if (environment === "examples" && args.length === 0) {
    for (const name of environments) {
      console.log(`Validando ${name} com .env.${name}.example`);
      compose(name, ["config", "--quiet"], true);
    }
  } else if (!environments.includes(environment) || !args.length) {
    throw new Error("Informe o ambiente e o comando do Compose.");
  } else if (args[0] === "health") {
    await checkHealth(environment);
  } else {
    compose(environment, args);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = error.status || 1;
}
