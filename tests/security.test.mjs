import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {repo,skill} from "../evals/protocol.mjs";
import {sha,readJSON,boundedRead,utf8} from "../plugins/veritas-research/skills/research/scripts/io.mjs";
import {verify,reviewDigest} from "../plugins/veritas-research/skills/research/scripts/verify.mjs";
const original=()=>readJSON(path.join(skill,"examples","ledger.json"));
test("refuses ambiguous numeric substrings in an operand's cited evidence",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-numbers-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const raw of ["1,200","1e3","−1","1/2","1.5","1:20","1–2","12,1","1\u202f000"]){
    const l=original(),s=l.sources[0],e=l.evidence[0];
    e.text="Observed "+raw+" and 100.";fs.writeFileSync(path.join(dir,s.capture),e.text);
    Object.assign(e,{start:0,end:[...e.text].length,line:1,locator:null});s.sha256=sha(e.text);
    l.calculations[0].inputs[0].value="1";l.reviews[0].review_digest=reviewDigest(l);
    assert.match(verify(l,dir).issues[0],/Untraced calculation input/,raw);
  }
});
test("bounded regular UTF-8 source files only",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-cap-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const f=path.join(dir,"file.txt");fs.writeFileSync(f,Buffer.alloc(64));
  assert.throws(()=>boundedRead(f,63));assert.throws(()=>boundedRead(dir));assert.throws(()=>utf8(Buffer.from([255])));
});
test("private and redirect URLs are inert metadata with no network-capable import",()=>{
  const l=original();l.sources[0].ref="http://127.0.0.1/private";l.sources[0].redirects=["http://example.invalid/redirect"];
  l.reviews[0].review_digest=reviewDigest(l);
  assert.equal(verify(l,path.join(skill,"examples")).mechanical,"PASS");
  for(const file of fs.readdirSync(path.join(skill,"scripts"))){
    const code=fs.readFileSync(path.join(skill,"scripts",file),"utf8");
    assert.doesNotMatch(code,/(?:node:(?:http|https|net|tls|child_process)|\bfetch\s*\(|\beval\s*\()/);
  }
});
test("non-model fixture package excludes gold and executable hooks",()=>{
  const dir=path.join(repo,"plugins","veritas-research");
  for(const name of ["evals","hooks",".mcp.json","node_modules"])assert.equal(fs.existsSync(path.join(dir,name)),false);
});
test("uncaptured source cannot supply an exact quote and unknown provenance stays unknown",()=>{
  const l=original();Object.assign(l.sources[0],{status:"unavailable",capture:null,sha256:null,access:"Original removed"});
  l.reviews[0].review_digest=reviewDigest(l);
  assert.match(verify(l,path.join(skill,"examples")).issues[0],/unavailable/);
});
test("genuine unresolved conflict survives strict report validation",()=>{
  const l=original(),root=path.join(skill,"examples");
  const source=fs.readFileSync(path.join(root,l.sources[0].capture),"utf8");
  const text="The panel excluded postal submissions.",start=source.indexOf(text);
  l.evidence.push({...l.evidence[0],id:"E2",start,end:start+text.length,line:3,text});
  Object.assign(l.claims[0],{text:"The panel counted completed forms across all submission channels.",type:"reported",state:"PARTIALLY_SUPPORTED",against:["E2"]});
  l.calculations=[];
  l.contradictions.push({id:"D1",claim:"C1",evidence:["E2"],disposition:"open",reason:"Fixture tests links and states only."});
  Object.assign(l.reviews[0],{evidence:["E1","E2"],state:"PARTIALLY_SUPPORTED",review_digest:reviewDigest(l)});
  assert.equal(verify(l,path.join(skill,"examples")).mechanical,"PASS");
});
