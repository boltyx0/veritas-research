// Run only after the native process exits. No file in the agent's task directory is executable input.
import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {helper} from "./strict-limit.mjs";

export const hostContract="runner-owned-standard-v1";

export async function deliverReport(handoff,task,work,runDir,scripts){
  const receipt={contract:hostContract,executor:"local Node runner",status:"BLOCKED",delivered_file:null,
    semantic_review:"unverified",semantic_accuracy:"ungraded"};
  if(handoff.result!=="HANDOFF")return {...receipt,error:"No completed, trace-bound ledger handoff"};
  const {boundedRead,canonical,parse,utf8,sha}=await import(pathToFileURL(path.join(scripts,"io.mjs")).href);
  const {reviewDigest,verify}=await import(pathToFileURL(path.join(scripts,"verify.mjs")).href);
  const {coverage}=await import(pathToFileURL(path.join(scripts,"coverage.mjs")).href);
  const staging=fs.mkdtempSync(path.join(runDir,"report-pending-"));
  try{
    const raw=boundedRead(path.join(work,"ledger.json"));
    if(sha(raw)!==handoff.submission_sha256)throw Error("Submitted bytes changed after trace assessment");
    const ledger=parse(utf8(raw)),digest=reviewDigest(ledger);
    const required=new Set(ledger.claims.map(c=>c.id));
    for(const review of ledger.reviews){
      if(!required.delete(review.claim) || review.method!=="self")throw Error("Expected one model-authored self-review per claim");
      if(review.review_digest!=="BIND_TO_DRAFT" && review.review_digest!==digest)throw Error("Stale or invalid review digest");
      review.review_digest=digest;
    }
    if(required.size)throw Error("Missing substantive claim reviews");
    const captures=path.join(staging,"captures");
    fs.mkdirSync(captures);
    if(!fs.lstatSync(path.join(work,"captures")).isDirectory())throw Error("Expected regular capture directory");
    for(const f of task.sources){
      const bytes=boundedRead(path.join(work,"captures",f.file));
      if(sha(bytes)!==sha(f.text))throw Error("Capture changed after handoff: "+f.file);
      fs.writeFileSync(path.join(captures,f.file),bytes,{flag:"wx",mode:0o600});
    }
    fs.writeFileSync(path.join(staging,"ledger.json"),canonical(ledger),{flag:"wx",mode:0o600});
    const child=spawnSync(process.execPath,[helper,"finish",scripts],{cwd:staging,encoding:"utf8",timeout:10000,windowsHide:true});
    receipt.finalizer_exit=child.status;
    if(child.error || child.status!==0)throw Error(child.error?.message??child.stderr.trim());
    const proof=JSON.parse(child.stdout),checked=verify(ledger,captures);
    const binding=coverage(ledger,checked,utf8(boundedRead(path.join(staging,"answer.txt"))));
    if(proof.mechanical!=="PASS" || proof.ledger_sha256!==checked.ledger_sha256 ||
      binding.format!=="answer" || proof.answer_sha256!==binding.answer_sha256)throw Error("Published bytes failed independent coverage check");
    const output=path.join(runDir,"validated");
    fs.renameSync(staging,output);
    return {...receipt,status:"VERIFIED",delivered_file:path.join(output,"answer.txt"),review_digest:digest,
      semantic_review:"submitted self-review; identity unauthenticated",
      submission_sha256:handoff.submission_sha256,mechanical:checked,coverage:binding};
  }catch(error){
    return {...receipt,status:"FAILED",error:error.message};
  }finally{
    if(fs.existsSync(staging))fs.rmSync(staging,{recursive:true,force:true});
  }
}
