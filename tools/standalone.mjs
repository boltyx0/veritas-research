// Install only the audited skill tree. Existing installations are moved aside on explicit update/removal.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {randomUUID} from "node:crypto";
const src=fileURLToPath(new URL("../plugins/veritas-research/skills/research/",import.meta.url));
const [action,dir,...rest]=process.argv.slice(2);
if(!["install","update","remove"].includes(action) || !dir || rest.length)throw Error("Use install|update|remove SKILLS_DIRECTORY");
const parent=path.resolve(dir),dst=path.join(parent,"research");
if(dst===path.resolve(src))throw Error("Distribution cannot be its own installation");
fs.mkdirSync(parent,{recursive:true});
const resolvedTarget=path.join(fs.realpathSync(parent),"research");
if(resolvedTarget===path.resolve(src) || resolvedTarget.startsWith(path.resolve(src)+path.sep))
  throw Error("Choose a directory outside the distribution skill");
const lock=path.join(parent,".veritas-research-install.lock");
const fd=fs.openSync(lock,"wx",0o600);
let stage=null,backup=null;
try{
  const exists=fs.existsSync(dst),marker=path.join(dst,".veritas-install.json");
  if(action==="install" && exists)throw Error("Name collision: research already exists");
  if(action!=="install" && (!exists || !fs.lstatSync(dst).isDirectory() || !fs.lstatSync(marker).isFile() ||
    JSON.parse(fs.readFileSync(marker,"utf8")).distribution!=="veritas-research"))
    throw Error("This directory is not a marked VERITAS installation");
  if(action!=="remove"){
    // Staging outside skills prevents Claude from discovering a second research/SKILL.md during an update.
    stage=fs.mkdtempSync(path.join(path.dirname(parent),".veritas-stage-"));
    fs.cpSync(src,stage,{recursive:true});
    fs.writeFileSync(path.join(stage,".veritas-install.json"),JSON.stringify({distribution:"veritas-research",version:"0.1.0"})+"\n",{flag:"wx"});
  }
  if(exists){
    backup=path.join(path.dirname(parent),"research-backup-"+randomUUID());
    fs.renameSync(dst,backup);
  }
  if(stage){fs.renameSync(stage,dst);stage=null;}
  console.log(JSON.stringify({action,directory:dst,previous:backup}));
}catch(e){
  if(backup && !fs.existsSync(dst))fs.renameSync(backup,dst);
  throw e;
}finally{
  if(stage)fs.rmSync(stage,{recursive:true,force:true});
  fs.closeSync(fd);fs.unlinkSync(lock);
}
