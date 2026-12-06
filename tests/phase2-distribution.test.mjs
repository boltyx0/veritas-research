import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const root=fileURLToPath(new URL("../",import.meta.url));
function project(t){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-dist-test-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  fs.mkdirSync(path.join(tmp,"tools"));
  for(const file of ["standalone.mjs","package.mjs"])fs.copyFileSync(path.join(root,"tools",file),path.join(tmp,"tools",file));
  fs.cpSync(path.join(root,"plugins"),path.join(tmp,"plugins"),{recursive:true});return tmp;
}
const run=(dir,tool,...args)=>spawnSync(process.execPath,[path.join(dir,"tools",tool),...args],{cwd:dir,encoding:"utf8"});
test("rejects recursive installation before creating any destination and records actual package version",t=>{
  const dir=project(t);
  const bad=path.join(dir,"plugins/veritas-research/skills/research/invalid-destination");
  assert.notEqual(run(dir,"standalone.mjs","install",bad).status,0);
  assert.equal(fs.existsSync(bad),false);
  const dest=path.join(dir,"project/skills");
  assert.equal(run(dir,"standalone.mjs","install",dest).status,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dest,"research/.veritas-install.json"))).version,
    JSON.parse(fs.readFileSync(path.join(dir,"plugins/veritas-research/.claude-plugin/plugin.json"))).version);
});
const hasBsdtar=["tar","bsdtar"].some(name=>spawnSync(name,["--version"],{encoding:"utf8"}).stdout?.includes("bsdtar"));
test("package verification preserves mismatched checksum and original archive",{skip:!hasBsdtar},t=>{
  const dir=project(t);
  assert.notEqual(run(dir,"package.mjs","--verify").status,0);
  const built=run(dir,"package.mjs");assert.equal(built.status,0,built.stderr);
  assert.equal(run(dir,"package.mjs","--verify").status,0);
  const dst=path.join(dir,"dist",JSON.parse(built.stdout).archive);
  const old=fs.readFileSync(dst);
  fs.writeFileSync(dst+".sha256","inconsistent receipt\n");
  const check=run(dir,"package.mjs");assert.notEqual(check.status,0);assert.match(check.stderr,/sidecar/);
  assert.equal(fs.readFileSync(dst+".sha256","utf8"),"inconsistent receipt\n");assert.deepEqual(fs.readFileSync(dst),old);
});
