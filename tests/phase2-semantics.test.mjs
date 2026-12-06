import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepare, publicSeed, score} from "../qualification/semantics/review.mjs";
import {livePacket, tasks} from "../qualification/semantics/live.mjs";

const {packet, key} = prepare(publicSeed);
const load = filename => JSON.parse(readFileSync(new URL("../qualification/semantics/" + filename, import.meta.url), "utf8"));
const row = (id, decision) => ({id, decision, rationale: "Unit-test placeholder."});
const review = judgments => ({packet_id: packet.packet_id, judgments});
const adverse = key.cases.filter(r => r.expected === "flag");
const valid = key.cases.filter(r => r.expected === "accept");

test("committed public and examiner files reproduce from locked development definitions", () => {
  assert.deepEqual(packet, load("blind-development.json"));
  assert.deepEqual(key, load("development-key.json"));
  assert.equal(key.cases.length, 36);
  assert.equal(new Set(key.cases.map(r => r.family)).size, 18);
  for (const item of adverse) assert.equal(valid.filter(r => r.family === item.family).length, 1);
  assert.equal(adverse.length, valid.length);
  assert.ok(key.cases.every(r => r.reason.length > 0));
});

test("public projection contains only claim and source data, every cited excerpt is exact", () => {
  assert.deepEqual(Object.keys(packet).sort(), ["instructions", "items", "packet_id", "version"]);
  for (const item of packet.items) {
    assert.deepEqual(Object.keys(item).sort(), ["claim", "id", "sources"]);
    assert.match(item.id, /^[a-f0-9]{16}$/);
    for (const s of item.sources) {
      assert.deepEqual(Object.keys(s).sort(), ["id", "quote", "text", "title"]);
      assert.ok(s.quote.length > 0 && s.text.includes(s.quote));
    }
  }
  const next = prepare("second-simulated-session");
  assert.notEqual(next.packet.packet_id, packet.packet_id);
  assert.ok(next.packet.items.every(r => packet.items.every(p => p.id !== r.id)));
  assert.deepEqual(next.packet.items.map(r => r.claim).sort(), packet.items.map(r => r.claim).sort());
});

test("review rates distinguish adverse misses, false rejections, unreviewable decisions and absent responses", () => {
  const results = score(key, review([
    row(adverse[0].id, "flag"), row(adverse[1].id, "accept"), row(valid[0].id, "flag"),
    row(valid[1].id, "accept"), row(valid[2].id, "unreviewable")
  ]));
  assert.equal(results.planned, 36);
  assert.equal(results.returned, 5);
  assert.equal(results.missing, 31);
  assert.equal(results.unreviewable, 1);
  assert.deepEqual(results.missed_weak_claims, {numerator: 1, denominator: 2, value: 0.5});
  assert.deepEqual(results.false_rejections, {numerator: 1, denominator: 2, value: 0.5});
  assert.deepEqual(results.decision_coverage, {numerator: 4, denominator: 36, value: 4 / 36});
  assert.equal(results.errors.length, 2);
  assert.equal(results.missing_ids.length, 31);
  assert.equal(results.detected_adverse_over_planned.denominator, 18);
  assert.equal(results.accepted_valid_over_planned.denominator, 18);
  assert.deepEqual(results.unreviewable_ids, [valid[2].id]);
  assert.equal(Object.keys(results.by_family).length, 18);
  assert.equal(results.by_family[valid[2].family].unreviewable, 1);
  const absent = score(key, review([]));
  assert.equal(absent.missed_weak_claims.value, null);
  assert.equal(absent.false_rejections.value, null);
  assert.equal(absent.decision_coverage.value, 0);
});

test("score rejects misbound, duplicate, foreign, invalid and unexplained decisions", () => {
  assert.throws(() => score(key, {...review([]), packet_id: "different"}), /mismatch/);
  assert.throws(() => score(key, review([row("no-such-id", "flag")])), /Unknown/);
  const item = row(adverse[0].id, "flag");
  assert.throws(() => score(key, review([item, item])), /duplicate/);
  assert.throws(() => score(key, review([{...item, decision: "maybe"}])), /Invalid/);
  assert.throws(() => score(key, review([{...item, rationale: " "}])), /rationale/);
});

test("expanded live tasks emit fixed-cutoff, digest-bound public prompts with examiner fields omitted", () => {
  assert.equal(tasks.length, 12);
  assert.equal(new Set(tasks.map(r => r.id)).size, 12);
  for (const t of tasks) {
    assert.equal(t.facets.length, 3);
    assert.ok(t.sources && t.decision);
    const p = livePacket(t.id, "2026-12-06T06:00:00Z");
    assert.deepEqual(Object.keys(p).sort(), ["cutoff_utc", "id", "prompt_sha256", "question"]);
    assert.match(p.prompt_sha256, /^[a-f0-9]{64}$/);
    assert.notEqual(p.prompt_sha256, livePacket(t.id, "2026-12-06T07:00:00Z").prompt_sha256);
  }
  for (const bad of ["2026-02-30T12:00:00Z", "bad", "2026-03-01", undefined])
    assert.throws(() => livePacket("lw01", bad), /cutoff/);
  assert.throws(() => livePacket("absent", "2026-12-06T06:00:00Z"), /Unknown/);
});
