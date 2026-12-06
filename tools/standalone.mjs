// Install only the audited skill tree. Existing installations are moved aside on explicit update/removal.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {randomUUID} from "node:crypto";
const src=fileURLToPath(new URL("../plugins/veritas-research/skills/research/",import.meta.url));
const {name:distribution,version}=JSON.parse(fs.readFileSync(new URL("../plugins/veritas-research/.claude-plugin/plugin.json",import.meta.url)));
const [action,dir,...rest]=process.argv.slice(2);
if(!["install","update","remove"].includes(action) || !dir || rest.length)throw Error("Use install|update|remove SKILLS_DIRECTORY");
const parent=path.resolve(dir),dst=path.join(parent,"research");
function insideSkill(candidate){
  const rel=path.relative(fs.realpathSync(src),candidate);
  return rel==="" || (rel!==".." && !rel.startsWith(".."+path.sep) && !path.isAbsolute(rel));
}
let existing=parent;
while(!fs.existsSync(existing))existing=path.dirname(existing);
if(insideSkill(path.resolve(fs.realpathSync(existing),path.relative(existing,dst))))throw Error("Choose a directory outside the distribution skill");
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
    fs.writeFileSync(path.join(stage,".veritas-install.json"),JSON.stringify({distribution,version})+"\n",{flag:"wx"});
  }
  if(exists){
    backup=path.join(path.dirname(parent),"research-backup-"+randomUUID());
    fs.renameSync(dst,backup);
  }
  if(stage){
    // Windows can briefly deny the directory rename after copying its files.
    // Retry only publication, under the existing install lock, while the target is absent.
    for(let attempt=0;;attempt++){
      try{fs.renameSync(stage,dst);break;}
      catch(error){
        if(process.platform!=="win32" || error.code!=="EPERM" || attempt>=3 ||
          fs.lstatSync(dst,{throwIfNoEntry:false}))throw error;
        await new Promise(resolve=>setTimeout(resolve,10*(attempt+1)));
      }
    }
    stage=null;
  }
  console.log(JSON.stringify({action,directory:dst,previous:backup}));
}catch(e){
  if(backup && !fs.existsSync(dst))fs.renameSync(backup,dst);
  throw e;
}finally{
  if(stage)fs.rmSync(stage,{recursive:true,force:true});
  fs.closeSync(fd);fs.unlinkSync(lock);
}
