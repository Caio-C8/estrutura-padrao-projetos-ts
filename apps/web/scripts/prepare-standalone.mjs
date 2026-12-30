import { accessSync, cpSync } from "node:fs";
import { resolve } from "node:path";

const webDir = resolve(import.meta.dirname, "..");
const standaloneDir = resolve(webDir, ".next/standalone/apps/web");

// Fail before copying if there is no production build to start.
accessSync(resolve(standaloneDir, "server.js"));

cpSync(resolve(webDir, "public"), resolve(standaloneDir, "public"), {
  recursive: true,
});
cpSync(
  resolve(webDir, ".next/static"),
  resolve(standaloneDir, ".next/static"),
  {
    recursive: true,
  },
);
