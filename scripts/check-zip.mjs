import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const archive = process.argv[2] || "hmp-school-admin.zip";
if (!existsSync(archive)) throw new Error(`Install ZIP not found: ${archive}`);

execFileSync("unzip", ["-t", archive], { stdio: "inherit" });
const listing = execFileSync("unzip", ["-Z1", archive], { encoding: "utf8" });
const entries = listing.split(/\r?\n/).filter(Boolean);
const expected = [
  "hmp-school-admin/package.json",
  "hmp-school-admin/README.md",
  "hmp-school-admin/INSTALL.md",
  "hmp-school-admin/data/hmp-school-admin.example.json",
  "hmp-school-admin/dist/server/main.js",
  "hmp-school-admin/dist/client/main.js",
  "hmp-school-admin/web/index.html",
  "hmp-school-admin/web/styles.css",
  "hmp-school-admin/web/app.js",
];
const roots = new Set(entries.map((entry) => entry.split("/")[0]));
if (roots.size !== 1 || !roots.has("hmp-school-admin")) {
  throw new Error("ZIP must contain exactly one top-level hmp-school-admin folder.");
}
for (const path of expected) {
  if (!entries.includes(path)) throw new Error(`ZIP is missing required file: ${path}`);
}
if (entries.some((entry) => entry.includes("/node_modules/") || entry.includes("/src/"))) {
  throw new Error("ZIP must not contain development dependencies or TypeScript source.");
}
if (entries.some((entry) => entry.startsWith("/") || entry.split("/").includes(".."))) {
  throw new Error("ZIP contains an unsafe archive path.");
}
console.log(`Install ZIP validated: ${entries.length} entries, all required runtime files present.`);
