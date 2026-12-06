// Run in ordinary PowerShell. Each underlying runner remains responsible for its own trace.
import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {createHash,randomUUID} from "node:crypto";
import {createInterface} from "node:readline/promises";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../../",import.meta.url)),base=path.join(root,".runs/phase4");
const resolve=f=>path.join(root,f);
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const cases=read(resolve("qualification/native/cases.json")).filter(x=>x.id!=="quick-date");
const controls=read(resolve("qualification/native/controls.json")).map(x=>x.id);
const ids=[...cases.map(x=>x.id),...controls,"native-reviewer"];
const version=read(resolve("plugins/veritas-research/.claude-plugin/plugin.json")).version;
if(version!=="0.2.0-rc.2")throw Error("Expected rc.2");
const [mode="plan",resume,...extra]=process.argv.slice(2);
if(extra.length || !["plan","run","resume"].includes(mode) || (mode==="resume")!==!!resume ||
   resume && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(resume))throw Error("Use plan | run | resume UUID");
if(mode==="plan"){console.log(JSON.stringify({version,sequence:ids,model_calls:0},null,2));process.exit(0);}
const key=resolve(".private/phase4-native/examiner.json");
const commitment=read(resolve("qualification/phase4/reviewer-commitment.json"));
if(createHash("sha256").update(fs.readFileSync(key)).digest("hex")!==commitment.key_sha256)throw Error("Local examiner material unavailable or changed");
const terminal=createInterface({input:process.stdin,output:process.stdout});
let consent;
try{consent=await terminal.question("Confirm sufficient remaining included Max usage and Usage credits OFF. Type INCLUDED: ");}finally{terminal.close();}
if(consent!=="INCLUDED")throw Error("Stopped before dispatch");
const auth=spawnSync("claude",["auth","status","--json"],{encoding:"utf8",timeout:10000});
const account=auth.status===0?JSON.parse(auth.stdout):{};
if(!account.loggedIn || account.authMethod!=="claude.ai" || account.subscriptionType!=="max" || account.apiProvider!=="firstParty")
  throw Error("Signed-in first-party Max account required");
const uuid=resume??randomUUID(),dir=path.join(base,uuid);
if(!resume){fs.mkdirSync(base,{recursive:true});fs.mkdirSync(dir,{mode:0o700});}
console.log("Qualification directory:",dir);
const summaryFile=path.join(dir,"summary.json"),lock=path.join(dir,"cohort.lock");
const lockFd=fs.openSync(lock,"wx",0o600);
function save(file,value){const scratch=file+"."+randomUUID()+".tmp";fs.writeFileSync(scratch,JSON.stringify(value,null,2)+"\n",{flag:"wx",mode:0o600});fs.renameSync(scratch,file);}
function localJSON(args){return JSON.parse(runLocal(args));}
function runLocal(args){
  const result=spawnSync(process.execPath,args,{cwd:root,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024,windowsHide:true});
  if(result.status!==0)throw Error(result.stderr||"Local summarizer failed");
  return result.stdout;
}
let summary;
try{
  summary=resume?read(summaryFile):{version,uuid,sequence:ids,runs:[]};
  if(summary.version!==version || JSON.stringify(summary.sequence)!==JSON.stringify(ids))throw Error("Cohort mismatch");
  summary.status="IN_PROGRESS";summary.reason=null;save(summaryFile,summary);
  for(const id of ids){
    const old=summary.runs.find(row=>row.case_id===id);
    if(old){if(old.status!=="VERIFIED" && !old.observed_failure)throw Error("Preserved interruption for "+id+"; inspect before a new experiment");continue;}
    const trial=path.join(dir,id);
    fs.mkdirSync(trial); // An existing incomplete attempt prevents redispatch.
    console.log("Running",id);
    const reviewer=id==="native-reviewer";
    const args=reviewer?[resolve("qualification/phase4/native-review.mjs"),"--included-only"]:
      [resolve("qualification/native/run.mjs"),"run",id,"--included-only"];
    const stdout=fs.openSync(path.join(trial,"runner.stdout.txt"),"wx"),stderr=fs.openSync(path.join(trial,"runner.stderr.txt"),"wx");
    let child;
    try{child=spawnSync(process.execPath,args,{cwd:trial,windowsHide:true,stdio:["ignore",stdout,stderr]});}
    finally{fs.closeSync(stdout);fs.closeSync(stderr);}
    const folder=path.join(trial,".runs/native");
    const children=fs.existsSync(folder)?fs.readdirSync(folder,{withFileTypes:true}).filter(x=>x.isDirectory()):[];
    const native=children.length===1?path.join(folder,children[0].name):null;
    const row={case_id:id,exit:child.status,status:"BLOCKED",directory:native,observation:null};
    summary.runs.push(row);save(summaryFile,summary);
    if(native){
      row.observation=localJSON([resolve("qualification/phase4/summarize-run.mjs"),native]);
      row.status=row.observation.status;
      if(row.observation.source_boundary?.observed_in_scope===false && row.status==="VERIFIED")row.status="FAILED";
      row.observed_failure=row.status==="FAILED" && [0,2].includes(child.status) && row.observation.process_exit===0 &&
        row.observation.model_response_completed===true && !row.observation.process_failure && !row.observation.malformed_trace && !row.observation.trace_gaps?.length;
    }
    save(path.join(trial,"summary.json"),row);save(summaryFile,summary);
    if(row.observation?.usage_stop)throw Error("Usage warning or overage indication after "+id+". Check current included capacity.");
    if((!row.observed_failure && (child.status!==0 || row.status!=="VERIFIED")) || row.observation?.malformed_trace || row.observation?.case_id!==id)
      throw Error("Unexpected or incomplete result for "+id+". Inspect the retained trace.");
  }
  summary.status=summary.runs.every(r=>r.status==="VERIFIED")?"COMPLETED":"COMPLETED_WITH_FAILURES";
  if(summary.status!=="COMPLETED")process.exitCode=2;
}catch(e){if(summary){summary.status="STOPPED";summary.reason=e.message;}console.error(e.message);process.exitCode=2;}
finally{
  try{
    if(summary){
      save(summaryFile,summary);
      const dirs=summary.runs.filter(r=>controls.includes(r.case_id) && r.directory && fs.existsSync(path.join(r.directory,"outcome.json"))).map(r=>r.directory);
      try{save(path.join(dir,"activation.json"),localJSON([resolve("qualification/native/activation.mjs"),...dirs]));}
      catch(e){summary.status="STOPPED";summary.reason="Activation cohort could not be aggregated: "+e.message;save(summaryFile,summary);process.exitCode=2;}
    }
  }finally{fs.closeSync(lockFd);fs.unlinkSync(lock);console.log("Qualification directory:",dir);}
}
