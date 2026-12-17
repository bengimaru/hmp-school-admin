import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const required = [
  "package.json",
  "README.md",
  "INSTALL.md",
  "data/hmp-school-admin.example.json",
  "dist/server/main.js",
  "dist/client/main.js",
  "web/index.html",
  "web/styles.css",
  "web/app.js",
];

for (const file of required) {
  if (!existsSync(file)) throw new Error(`Missing runtime file: ${file}`);
}

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
if (manifest.name !== "hmp-school-admin") throw new Error("Resource manifest name mismatch.");

const serverScripts = manifest.mafiahub?.serverScripts ?? [];
const clientScripts = manifest.mafiahub?.clientScripts ?? [];
const declaredScripts = [...serverScripts, ...clientScripts];
if (declaredScripts.length === 0) throw new Error("Manifest declares no runtime scripts.");
for (const file of declaredScripts) {
  if (typeof file !== "string" || !existsSync(file)) {
    throw new Error(`Manifest script is missing from the install package: ${String(file)}`);
  }
}
if (!serverScripts.includes("dist/server/main.js")) {
  throw new Error("Manifest must load the compiled server entrypoint.");
}
if (!clientScripts.includes("dist/client/main.js")) {
  throw new Error("Manifest must load the compiled client entrypoint.");
}
if (!(manifest.mafiahub?.files ?? []).includes("web/**")) {
  throw new Error("Manifest must include the bundled web UI.");
}
const dependencies = manifest.mafiahub?.resourceDependencies ?? [];
if (dependencies.some((item) => (typeof item === "string" ? item : item.name) === "hmp-ui")) {
  throw new Error("A separate hmp-ui resource must not be required.");
}
for (const name of ["hmp-mysql", "hmp-core", "hmp-houses"]) {
  if (!dependencies.some((item) => (typeof item === "string" ? item : item.name) === name)) {
    throw new Error(`Missing required resource dependency: ${name}`);
  }
}

const out = join("build", "hmp-school-admin");
rmSync("build", { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const file of required) {
  const dest = join(out, file);
  mkdirSync(join(dest, ".."), { recursive: true });
  cpSync(file, dest, { recursive: true });
}

console.log("Install package validated:", out);
console.log("Manifest scripts:", declaredScripts.join(", "));
console.log("Runtime files:", required.join(", "));
