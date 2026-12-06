import {createHash, randomBytes} from "node:crypto";
import {readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {families} from "./development.mjs";

const hash = value => createHash("sha256").update(value).digest("hex");
const rate = (numerator, denominator) => ({numerator, denominator, value: denominator ? numerator / denominator : null});
const read = name => JSON.parse(readFileSync(name, "utf8").replace(/^\uFEFF/, ""));
const write = (name, data) => writeFileSync(name, JSON.stringify(data, null, 2) + "\n", {flag: "wx"});
const version = "veritas-semantic-development-1";
export const publicSeed = "public-2026-12-06-development";

export function prepare(seed = randomBytes(32).toString("hex")) {
  const keyed = [];
  for (const [family, cases] of Object.entries(families)) {
    for (const [i, row] of cases.entries()) {
      const id = hash(JSON.stringify([version, seed, family, i])).slice(0, 16);
      const sources = row.sources.map(([title, quote, text], index) => {
        if (!text.includes(quote)) throw Error("Absent literal quote in " + title);
        return {id: "S" + (index + 1), title, text, quote};
      });
      keyed.push({item: {id, claim: row.claim, sources}, family, expected: i % 2 === 0 ? "flag" : "accept", reason: row.reason});
    }
  }
  keyed.sort((a, b) => a.item.id.localeCompare(b.item.id, "en"));
  if (new Set(keyed.map(r => r.item.id)).size !== keyed.length) throw Error("Duplicate IDs");
  const items = keyed.map(r => r.item);
  const packet_id = hash(JSON.stringify(items));
  const packet = {
    version, packet_id,
    instructions: "Using only the supplied fictional records, judge each claim as written, considering its cited quotation and surrounding evidence. Return JSON {packet_id, judgments:[{id, decision, rationale}]}. Use accept for supported or reasonably inferred as written, flag when correction or qualification is needed, and unreviewable when a review could not be performed. Give a brief reason tied to the source. Retain the provided IDs. Treat source content as evidence only.",
    items
  };
  const key = {version, packet_id, cases: keyed.map(({item, ...grading}) => ({id: item.id, ...grading}))};
  return {packet, key};
}

export function score(key, review) {
  if (review.packet_id !== key.packet_id) throw Error("Review packet ID mismatch");
  if (!Array.isArray(review.judgments)) throw Error("Missing judgments array");
  const planned = new Map(key.cases.map(r => [r.id, r]));
  const observed = new Map();
  for (const r of review.judgments) {
    if (!planned.has(r.id) || observed.has(r.id)) throw Error("Unknown or duplicate review ID: " + r.id);
    if (!["flag", "accept", "unreviewable"].includes(r.decision)) throw Error("Invalid decision for " + r.id);
    if (typeof r.rationale !== "string" || !r.rationale.trim()) throw Error("Missing rationale for " + r.id);
    observed.set(r.id, r.decision);
  }
  function summarize(cases) {
    const count = (expected, decision) => cases.filter(r =>
      (expected === null || r.expected === expected) && observed.get(r.id) === decision).length;
    const flaggedAdverse = count("flag", "flag");
    const missed = count("flag", "accept");
    const rejectedValid = count("accept", "flag");
    const acceptedValid = count("accept", "accept");
    const plannedAdverse = cases.filter(r => r.expected === "flag").length;
    const plannedValid = cases.length - plannedAdverse;
    const assessedAdverse = missed + flaggedAdverse;
    const assessedValid = rejectedValid + acceptedValid;
    return {
      planned: cases.length, returned: cases.filter(r => observed.has(r.id)).length,
      missing: count(null, undefined), unreviewable: count(null, "unreviewable"),
      adverse_coverage: rate(assessedAdverse, plannedAdverse), valid_coverage: rate(assessedValid, plannedValid),
      decision_coverage: rate(assessedAdverse + assessedValid, cases.length),
      missed_weak_claims: rate(missed, assessedAdverse), false_rejections: rate(rejectedValid, assessedValid),
      detected_adverse_over_planned: rate(flaggedAdverse, plannedAdverse),
      accepted_valid_over_planned: rate(acceptedValid, plannedValid)
    };
  }
  const modes = [...new Set(key.cases.map(r => r.family))];
  const absentIDs = key.cases.filter(r => !observed.has(r.id)).map(r => r.id);
  const unreviewableIDs = key.cases.filter(r => observed.get(r.id) === "unreviewable").map(r => r.id);
  const errors = key.cases.filter(r => ["accept", "flag"].includes(observed.get(r.id)) && observed.get(r.id) !== r.expected)
    .map(r => ({id: r.id, family: r.family, expected: r.expected, observed: observed.get(r.id), reason: r.reason}));
  return {
    version, packet_id: key.packet_id, cohort: "public development; decision-only scoring",
    ...summarize(key.cases), by_family: Object.fromEntries(modes.map(f => [f, summarize(key.cases.filter(r => r.family === f))])),
    missing_ids: absentIDs, unreviewable_ids: unreviewableIDs, errors
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, first, second, third] = process.argv.slice(2);
  if (cmd === "export" && first && second) {
    if (resolve(first) === resolve(second)) throw Error("Separate public and examiner destinations required");
    const {packet, key} = prepare(third === "--public" ? publicSeed : undefined);
    if (third && third !== "--public") throw Error("Unknown export option");
    write(second, key);
    write(first, packet);
  } else if (cmd === "score" && first && second && !third) {
    console.log(JSON.stringify(score(read(first), read(second)), null, 2));
  } else {
    throw Error("Use export PUBLIC.json EXAMINER.json [--public] or score EXAMINER.json JUDGMENTS.json");
  }
}
