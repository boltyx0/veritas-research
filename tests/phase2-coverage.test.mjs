import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {answer,coverage,coveragePacket,recordReview} from "../plugins/veritas-research/skills/research/scripts/coverage.mjs";
import {verify,report} from "../plugins/veritas-research/skills/research/scripts/verify.mjs";
import {readJSON} from "../plugins/veritas-research/skills/research/scripts/io.mjs";
const skill=fileURLToPath(new URL("../plugins/veritas-research/skills/research/",import.meta.url)),root=path.join(skill,"examples");
const file=path.join(root,"ledger.json"),l=readJSON(file),r=verify(l,root);
test("both exact deliverables are bound to current checked captures",()=>{
  assert.equal(coverage(l,r,answer(l,r)).format,"answer");
  assert.equal(coverage(l,r,report(l,r)).format,"export");
  assert.throws(()=>answer(l,{...r}));
});
test("appending prose, removing a caveat or changing a number exits the strict boundary",()=>{
  const text=answer(l,r);
  for(const changed of [text+"All households improved.",text.replace(/Qualification — [^\n]+/,""),text.replace("25%","25 pp"),text.trimEnd()])
    assert.equal(coverage(l,r,changed).boundary,"OUTSIDE_VALIDATED_OUTPUT");
});
test("semantic line annotation requires current bindings, complete segmentation and linked evidence",()=>{
  const p=coveragePacket(l,r,"Completed panel forms increased by 25%.\nThis proves every household participated.\n");
  const v={answer_sha256:p.answer_sha256,ledger_sha256:p.ledger_sha256,reviewer:"unit test",lines:[
    {id:"L1",assertions:[{quote:"25%",judgment:"mapped",claim:"C1",evidence:["E1"],reason:"Scoped percentage."}]},
    {id:"L2",assertions:[{quote:"every household",judgment:"unrecorded",reason:"Population exceeds the panel."}]}]};
  assert.equal(recordReview(p,v).contested.length,1);
  assert.equal(recordReview(p,v).boundary,"OUTSIDE_VALIDATED_OUTPUT");
  for(const fn of [x=>x.lines.pop(),x=>x.lines.push(x.lines[0]),x=>x.lines[0].assertions[0].evidence=["other"],x=>x.answer_sha256="changed"]){
    const bad=structuredClone(v);fn(bad);assert.throws(()=>recordReview(p,bad));
  }
  const mistaken=structuredClone(v);mistaken.lines[1]={id:"L2",assertions:[],nonmaterial_reason:"Reviewer's erroneous judgment."};
  const record=recordReview(p,mistaken);
  assert.equal(record.reviewer_authenticated,false);assert.equal(record.boundary,"OUTSIDE_VALIDATED_OUTPUT");
});
test("real CLI checks delivered file bytes and refuses invalid ledger without emitting strict answer",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-delivery-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const cli=(...args)=>spawnSync(process.execPath,[path.join(skill,"scripts/veritas.mjs"),...args],{encoding:"utf8"});
  const rendered=cli("answer",file,root);
  assert.equal(rendered.status,0);
  const dst=path.join(dir,"answer.txt");fs.writeFileSync(dst,rendered.stdout);
  assert.equal(cli("coverage",file,root,dst).status,0);
  fs.appendFileSync(dst,"New fact.");assert.equal(cli("coverage",file,root,dst).status,2);
  const broken=structuredClone(l);broken.evidence[0].text+="x";const ledger=path.join(dir,"bad.json");fs.writeFileSync(ledger,JSON.stringify(broken));
  const failed=cli("answer",ledger,root);assert.equal(failed.status,2);assert.equal(failed.stdout,"");
});
