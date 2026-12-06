// Exercise only temporary Claude state. Do not change a user's configured marketplace.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const root=fileURLToPath(new URL("../",import.meta.url));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-install-"));
const env={...process.env,CLAUDE_CONFIG_DIR:path.join(dir,"config"),CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1"};
const steps=[];
function run(args,expect) {
  const start=performance.now();
  const p=spawnSync("claude",args,{cwd:dir,env,encoding:"utf8",timeout:30000,windowsHide:true});
  const output=(p.stdout??"")+(p.stderr??"");
  const ok=p.status===0 && (!expect || expect.test(output));
  steps.push({args,exit:p.status,ok,ms:Math.round(performance.now()-start),output:output.replaceAll(dir,"<temp>").replaceAll(root,"<repository>/").slice(0,3800)});
  if(!ok)throw Error(p.error?.message ?? "CLI step failed");
}
try{
  run(["--version"]);
  run(["plugin","validate","--strict",path.join(root,"plugins/veritas-research")],/veritas-research:research/);
  run(["plugin","validate","--strict",path.join(root,".claude-plugin/marketplace.json")]);
  run(["plugin","marketplace","add",root]);
  const id="veritas-research@veritas-local";
  run(["plugin","install",id]);
  run(["plugin","list","--json"],/veritas-research@veritas-local/);
  run(["plugin","details",id],/research/);
  run(["plugin","marketplace","update","veritas-local"]);
  run(["plugin","update",id]);
  run(["plugin","uninstall",id]);
  run(["plugin","marketplace","remove","veritas-local"]);
  const current=spawnSync("claude",["plugin","list","--json"],{cwd:dir,env,encoding:"utf8",timeout:30000});
  if(current.status!==0 || current.stdout.includes(id))throw Error("Uninstallation could not be confirmed");
}catch(e){steps.push({error:e.message});process.exitCode=1;}
finally{
  console.log(JSON.stringify({platform:process.platform,steps},null,2));
  fs.rmSync(dir,{recursive:true,force:true});
}
