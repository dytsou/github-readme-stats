/**
 * Packs the package with pnpm (the same tool the publish workflow uses), checks
 * that the published manifest has no install-time scripts, installs the tarball
 * into a clean project, and type-checks consumer-check/ against it.
 */
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const root = resolve(import.meta.dirname, "..");
const tsc = join(root, "node_modules", ".bin", "tsc");

const run = (cmd: string, args: string[], cwd: string) => {
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
};

// Reads one file from a .tgz (ustar) in-process, so no external tar is looked up on PATH.
const readTarEntry = (tgzPath: string, entryName: string) => {
  const tar = gunzipSync(readFileSync(tgzPath));
  const field = (start: number, end: number) =>
    tar.toString("utf8", start, end).split("\0")[0].trim();
  for (let header = 0; header + 512 <= tar.length;) {
    const name = field(header, header + 100);
    if (name === "") {
      break;
    }
    const size = Number.parseInt(field(header + 124, header + 136), 8);
    const body = header + 512;
    if (name === entryName) {
      return tar.toString("utf8", body, body + size);
    }
    header = body + Math.ceil(size / 512) * 512;
  }
  throw new Error(`${entryName} not found in ${tgzPath}`);
};

// --ignore-scripts keeps the repo's own prepare (husky) out of this check.
run(tsc, ["-p", "tsconfig.build.json"], root);

const packDir = mkdtempSync(join(tmpdir(), "grs-pack-"));
run("pnpm", ["pack", "--ignore-scripts", "--pack-destination", packDir], root);
const tarball = readdirSync(packDir).find((f) => f.endsWith(".tgz"));
if (!tarball) {
  throw new Error("pnpm pack produced no tarball");
}
const tgz = join(packDir, tarball);

// Consumers do not have this repo's dev tools, so no install-time script may ship.
const manifest = JSON.parse(readTarEntry(tgz, "package/package.json")) as {
  name?: string;
  scripts?: Record<string, string>;
};
if (!manifest.name) {
  throw new Error("could not read package.json from the tarball");
}
const installScripts = [
  "preinstall",
  "install",
  "postinstall",
  "prepare",
].filter((name) => manifest.scripts?.[name] !== undefined);
if (installScripts.length > 0) {
  throw new Error(
    `published manifest has install scripts: ${installScripts.join(", ")}`,
  );
}

const consumer = mkdtempSync(join(tmpdir(), "grs-consumer-"));
writeFileSync(
  join(consumer, "package.json"),
  JSON.stringify({ name: "consumer", private: true, type: "module" }),
);
run("npm", ["install", tgz, "--no-audit", "--no-fund"], consumer);

cpSync(join(root, "consumer-check"), consumer, { recursive: true });
run(tsc, ["-p", join(consumer, "tsconfig.json")], consumer);
console.log("consumer types OK; published manifest has no install scripts");
