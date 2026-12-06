import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {packet, report, verify, reviewDigest, containsValue} from "../plugins/veritas-research/skills/research/scripts/verify.mjs";
import {calculate} from "../plugins/veritas-research/skills/research/scripts/arithmetic.mjs";
import {readJSON,sha} from "../plugins/veritas-research/skills/research/scripts/io.mjs";

const root=fileURLToPath(new URL("../plugins/veritas-research/skills/research/examples/",import.meta.url));
const example=()=>readJSON(path.join(root,"ledger.json"));
function check(l,directory=root) {
  for (const r of l.reviews) r.review_digest=reviewDigest(l);
  return verify(l,directory);
}
function capture(t,l,text) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"veritas-audit-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,l.sources[0].capture),text);
  l.sources[0].sha256=sha(text);
  return dir;
}
test("honors an explicit source limit before checking or emitting any reviewer packet",()=>{
  for (const mode of ["QUICK","STANDARD","DEEP","AUDIT","OFFLINE","SOURCE-ONLY"]) {
    const l=example();l.session.mode=mode;
    l.sources.push({...l.sources[0],id:"S2"});l.evidence[0].source="S2";
    assert.match(check(l).issues[0],/outside declared boundary/);
    assert.throws(()=>packet(l),/outside declared boundary/);
  }
  const l=example();l.session.mode="STANDARD";l.session.allowed_sources=[];
  assert.equal(check(l).mechanical,"PASS");
  l.evidence[0].source="missing";
  assert.throws(()=>packet(l),/Unresolved reference/);
  const invalidFile=example();invalidFile.sources[0].capture="nested/survey.txt";
  assert.throws(()=>packet(invalidFile),/plain .txt filename/);
});
test("reviewers receive material qualifications while proposed verdicts stay private",()=>{
  const l=example(); l.session.assumptions=["Survey window includes May."];
  l.contradictions=[{id:"D1",claim:"C1",evidence:["E1"],disposition:"open",reason:"Author's proposed rationale."}];
  const p=packet(l);
  assert.deepEqual(p.assumptions,l.session.assumptions);assert.deepEqual(p.limitations,l.session.limitations);
  assert.deepEqual(p.claims[0].limitations,l.claims[0].limitations);assert.equal(p.claims[0].type,"calculated");
  assert.deepEqual(p.disputes,[{id:"D1",claim:"C1",evidence:["E1"]}]);
  assert.equal(p.claims[0].state,undefined);assert.equal(p.reviews,undefined);
  assert.equal(p.sources[0].assessment,undefined);
});
test("count budgets must be integers and monetary estimates may be fractional",()=>{
  for(const name of ["tool_calls","model_calls","tokens"]) for(const field of ["limit","used"]) {
    const l=example();l.session.budget[field][name]=0.5;assert.match(check(l).issues[0],/wrong type/);
  }
  const l=example();l.session.budget.used.cost_usd=0.005;
  assert.equal(check(l).mechanical,"PASS");
});
test("current review cannot predate the cited capture and coarse dates retain precision",()=>{
  const l=example();l.reviews[0].at="2026-05-01T00:00:00Z";
  assert.match(check(l).issues[0],/predates cited capture/);
  l.reviews[0].at=l.sources[0].retrieved;
  Object.assign(l.sources[0],{published:"2026-05-31",modified:"2026"});
  assert.equal(check(l).mechanical,"PASS");
  l.sources[0].modified="2025-12";assert.match(check(l).notes[0],/modification before publication/);
});
test("export requires its authentic in-process validation receipt and the same ledger",()=>{
  const l=example(),r=check(l);
  const output=report(l,r);
  for(const token of ["Review identity is operator-attested","Budget totals and limits are operator-declared",
    "line 2","section:Quarterly notice","operator-declared totals and limits"]) {
    assert.ok((output+JSON.stringify(r)).includes(token));
  }
  l.claims[0].text="Edited claim";assert.throws(()=>report(l,r),/matching current PASS/);
  assert.throws(()=>report(example(),{...r}),/matching current PASS/);
  const valid=example(),receipt=check(valid);receipt.notes.push("Edited receipt");
  assert.throws(()=>report(valid,receipt),/matching current PASS/);
});
test("Unicode separators in source fields stay within a single report line",()=>{
  const l=example();l.sources[0].title="Quarterly\u2028notice\u2029appendix";
  const output=report(l,check(l));
  assert.ok(output.includes("Quarterly\\u2028notice\\u2029appendix"));
  assert.doesNotMatch(output,/[\u2028\u2029]/u);
});
test("a percent calculation must be rendered with the corresponding unit",()=>{
  const l=example();l.claims[0].text="Completed forms increased by 25 percentage points.";
  assert.match(check(l).issues[0],/result with its unit/);
  for(const text of ["25%","25 percent","25 per cent"]) {
    l.claims[0].text="Completed forms increased by "+text+".";
    assert.equal(check(l).mechanical,"PASS");
  }
});
test("space grouping and Unicode fraction slash fragments do not establish operands",()=>{
  for(const [text,value] of [["1 000 forms","1"],["1 000 forms","000"],["1⁄2 of the panel","1"],["1⁄2 of the panel","2"]])
    assert.equal(containsValue(text,value),false);
  assert.equal(containsValue("80 in April and 100 in May.","100"),true);
});
test("FX requires a positive rate and a standalone date in its cited passage",t=>{
  const l=example(),n=l.calculations[0],e=l.evidence[0];
  Object.assign(n,{op:"fx",inputs:[{value:"80",unit:"USD",evidence:e.id},{value:"0.5",unit:"EUR/USD",evidence:e.id}],
    result:"40",unit:"EUR",rate_date:"2026-05-01",places:0});
  const make=text=>{Object.assign(e,{start:0,end:[...text].length,line:1,locator:null,text});return capture(t,l,text);};
  l.claims[0].text="The converted amount is EUR 40.";
  assert.match(check(l,make("Amount 80 USD. Rate 0.5 EUR/USD. Record X2026-05-011.")).issues[0],/Untraced FX date/);
  const r=check(l,make("Amount 80 USD. Rate 0.5 EUR/USD on 2026-05-01."));
  assert.equal(r.mechanical,"PASS");assert.match(report(l,r),/rate date 2026-05-01/);
  n.inputs[1].value="-0.5";assert.throws(()=>calculate(n),/positive/);
  Object.assign(n,{op:"convert"});assert.throws(()=>calculate(n),/only valid for FX/);
  Object.assign(n,{rate_date:null,places:13});assert.throws(()=>calculate(n),/precision/);
});
test("identical captured spans under two passage IDs cannot constitute opposing evidence",()=>{
  const l=example();l.evidence.push({...l.evidence[0],id:"E2"});l.claims[0].against=["E2"];
  l.contradictions=[{id:"D1",claim:"C1",evidence:["E2"],disposition:"resolved",reason:"Reviewed."}];
  l.reviews[0].evidence=["E1","E2"];assert.match(check(l).issues[0],/Same captured span/);
});
test("shared DOI or HTTP reference with a different fragment appears in the report",()=>{
  const l=example(),s=l.sources[0];Object.assign(s,{ref:"https://example.invalid/document#a",doi:"10.1234/Ab"});
  l.sources.push({...s,id:"S2",ref:"https://example.invalid/document#b",doi:"10.1234/aB"});
  l.session.allowed_sources.push("S2");const r=check(l);
  assert.equal(r.mechanical,"PASS");
  assert.ok(r.duplicates.some(g=>g.basis==="doi 10.1234/ab"));
  assert.match(report(l,r),/Shared source attribute "url https:\/\/example.invalid\/document"/);
});
test("sparse positions preserve Unicode, page and heading boundaries in line-dense captures",t=>{
  const l=example(),e=l.evidence[0],prefix="# First\n"+"\n".repeat(80000)+"𐐀\f\n# Second\n";
  const dir=capture(t,l,prefix+e.text);
  Object.assign(e,{start:[...prefix].length,end:[...prefix+e.text].length,line:80004,locator:"section:Second"});
  assert.equal(check(l,dir).mechanical,"PASS");
  e.locator="page:2";assert.equal(check(l,dir).mechanical,"PASS");
  e.line=1;assert.match(check(l,dir).issues[0],/Incorrect line/);
});
test("schema text length follows Unicode code points",()=>{
  const l=example();l.session.question="🟡".repeat(16384);assert.equal(check(l).mechanical,"PASS");
  l.session.question+="x";assert.match(check(l).issues[0],/invalid string/);
});
