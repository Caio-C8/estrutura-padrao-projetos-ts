import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const [folder] = process.argv.slice(2);
if (process.argv.length !== 3 || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(folder)) {
  throw new Error("Informe apenas o nome da pasta da migration.");
}

const database = "packages/database";
const migrations = realpathSync(join(database, "migrations", "app"));
const file = join(migrations, folder, "migration.ts");
if (realpathSync(file) !== file) {
  throw new Error("A migration deve estar dentro de migrations/app.");
}

execFileSync(process.execPath, [file], { cwd: database, stdio: "inherit" });
