import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";

export function installCandidate(temp,source){
  const folder=fs.realpathSync(source),catalog=path.dirname(path.dirname(folder));
  const env={...process.env,CLAUDE_CONFIG_DIR:path.join(temp,"local-config"),CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1"};
  const {name}=JSON.parse(fs.readFileSync(path.join(catalog,".claude-plugin","marketplace.json")));
  function cli(...args){
    const p=spawnSync("claude",["plugin",...args],{env,cwd:temp,encoding:"utf8",timeout:30000,windowsHide:true});
    if(p.status!==0)throw Error("Native plugin "+args[0]+" failed: "+(p.stderr||p.stdout||p.error?.message));
    return p.stdout;
  }
  cli("validate","--strict",folder);
  cli("marketplace","add",catalog);
  const id="veritas-research@"+name;
  cli("install",id);
  const entry=JSON.parse(cli("list","--json")).find(e=>e.id===id && e.enabled);
  if(!entry)throw Error("Installed plugin missing from CLI inventory");
  const root=fs.realpathSync(entry.readFromFolder??entry.installPath);
  const rel=path.relative(fs.realpathSync(temp),root);
  if(root!==folder && (!rel || rel===".." || rel.startsWith(".."+path.sep) || path.isAbsolute(rel)))throw Error("Unexpected registered plugin location");
  const details=cli("details",id);
  return {root,id,version:entry.version,details};
}
