import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
const required=["package.json","dist/server/main.js","dist/client/main.js","web/index.html","web/styles.css","web/app.js"];
for(const file of required) if(!existsSync(file)) throw new Error(`Missing runtime file: ${file}`);
const manifest=JSON.parse(readFileSync("package.json","utf8"));
if(manifest.name!=="hmp-school-admin") throw new Error("Resource manifest name mismatch.");
if((manifest.mafiahub?.files||[]).some(x=>String(x).includes("hmp-ui"))) throw new Error("A separate hmp-ui resource must not be packaged.");
const out=join("build","hmp-school-admin");
rmSync("build",{recursive:true,force:true});mkdirSync(out,{recursive:true});
for(const file of required) {
  const dest=join(out,file);mkdirSync(join(dest,".."),{recursive:true});cpSync(file,dest,{recursive:true});
}
console.log("Package validated:",out);
console.log("Runtime files:",required.join(", "));
