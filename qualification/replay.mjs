// Genuine local CLI execution on the shipped example; no research model participates.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const repo=fileURLToPath(new URL("../",import.meta.url));
const skill=path.join(repo,"plugins/veritas-research/skills/research"),cli=path.join(skill,"scripts/veritas.mjs");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-coverage-"));
const hash=t=>createHash("sha256").update(t).digest("hex"),steps=[];
function command(...args){
  const start=performance.now(),r=spawnSync(process.execPath,[cli,...args],{cwd:tmp,encoding:"utf8"});
  steps.push({args,exit:r.status,elapsed_ms:Math.round(performance.now()-start),stdout_sha256:hash(r.stdout??""),stderr:r.stderr??""});
  return r;
}
try{
  for(const f of ["ledger.json","survey.txt"])fs.copyFileSync(path.join(skill,"examples",f),path.join(tmp,f));
  const packet=JSON.parse(command("packet","ledger.json").stdout);
  const validated=JSON.parse(command("check","ledger.json",".").stdout);
  const rendered=command("answer","ledger.json",".");
  if(rendered.status!==0)throw Error("Render failed");
  fs.writeFileSync(path.join(tmp,"answer.txt"),rendered.stdout);
  const exact=JSON.parse(command("coverage","ledger.json",".","answer.txt").stdout);
  fs.appendFileSync(path.join(tmp,"answer.txt"),"This change applied to all households.\n");
  const changed=command("coverage","ledger.json",".","answer.txt");
  if(validated.mechanical!=="PASS" || exact.boundary!=="EXACT_VALIDATED_OUTPUT" || changed.status!==2)throw Error("Unexpected coverage result");
  console.log(JSON.stringify({at:new Date().toISOString(),type:"authored example; actual downstream CLI replay",steps,
    ledger_sha256:validated.ledger_sha256,review_digest:packet.review_digest,unchanged:exact,appended:JSON.parse(changed.stdout),
    research_model_calls:0,semantic_review_performed_in_replay:false},null,2));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
