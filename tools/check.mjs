import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  if(e.name.startsWith(".") || e.name==="node_modules")return [];
  const f=path.join(dir,e.name);
  return e.isDirectory()?walk(f):[f];
});
const paths=walk(root);
for(const f of paths.filter(x=>x.endsWith(".mjs"))){
  const source=fs.readFileSync(f,"utf8");
  if(/^.*[^\S\r\n]+$/m.test(source.replaceAll("\r\n","\n")))throw Error("Trailing whitespace in "+f);
  if(/^\s*debugger\b/m.test(source))throw Error("Debugger statement in "+f);
  const p=spawnSync(process.execPath,["--check",f],{encoding:"utf8"});
  if(p.status!==0)throw Error(p.stderr);
}
for(const f of paths.filter(x=>x.endsWith(".json")))JSON.parse(fs.readFileSync(f,"utf8"));
const pkg=JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));
if(Object.keys(pkg.dependencies??{}).length || Object.keys(pkg.devDependencies??{}).length)throw Error("Dependency policy requires review of new packages");
const marketplace=JSON.parse(fs.readFileSync(path.join(root,".claude-plugin/marketplace.json"),"utf8"));
if(!marketplace.owner.name || marketplace.plugins.length!==1)throw Error("Marketplace owner/entry mismatch");
const entry=marketplace.plugins[0],plugin=path.resolve(root,entry.source);
if(!plugin.startsWith(path.resolve(root)+path.sep))throw Error("Invalid local package source");
const meta=JSON.parse(fs.readFileSync(path.join(plugin,".claude-plugin/plugin.json"),"utf8"));
if(meta.name!==entry.name || meta.version!==pkg.version)throw Error("Package version/name mismatch");
const md=fs.readFileSync(path.join(plugin,"skills/research/SKILL.md"),"utf8").replaceAll("\r\n","\n");
if(!/^---\nname: research\ndescription: [^\n]+\n/.test(md) || !md.includes("$ARGUMENTS"))throw Error("Skill metadata or arguments missing");
for(const [,target] of md.matchAll(/\]\((references\/[^)]+)\)/g))fs.accessSync(path.join(plugin,"skills/research",target));
console.log("Syntax, JSON, package linkage, skill references and zero npm dependencies checked.");
