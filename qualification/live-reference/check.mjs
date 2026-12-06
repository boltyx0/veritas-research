import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {livePacket} from "../semantics/live.mjs";

const cohort=JSON.parse(readFileSync(new URL("./public-development.json",import.meta.url),"utf8"));
const sourceIds=new Set(cohort.sources.map(s=>s.id));
const excerptIds=new Set(cohort.excerpts.map(e=>e.id));
assert.equal(cohort.classification,"PUBLIC DEVELOPMENT");
assert.deepEqual(cohort.cases.map(c=>c.id),["lw06","lw09"]);
assert.equal(sourceIds.size,cohort.sources.length);
assert.equal(excerptIds.size,cohort.excerpts.length);
for(const e of cohort.excerpts){
  assert.ok(sourceIds.has(e.source) && e.locator && e.excerpt,e.id);
  assert.equal(createHash("sha256").update(e.excerpt,"utf8").digest("hex"),e.excerpt_sha256,e.id);
}
for(const c of cohort.cases){
  const packet=livePacket(c.id,cohort.cutoff_utc);
  assert.equal(c.question,packet.question);
  assert.ok(c.facets.length>0);
  for(const f of c.facets)assert.ok(f.evidence.length && f.evidence.every(id=>excerptIds.has(id)),f.claim);
}
console.log(JSON.stringify({classification:cohort.classification,cutoff_utc:cohort.cutoff_utc,
  reference_cases:cohort.cases.length,official_pages:sourceIds.size,verified_excerpt_hashes:excerptIds.size}));
