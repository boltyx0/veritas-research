import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import test from "node:test";
import {cases, repo, sources, taskPacket, reviewerClaims} from "../evals/protocol.mjs";
import {rubrics} from "../evals/metrics.mjs";

const item = cases.find(c => c.id === "loom-01");
const secret = "EXAMINER_CANARY_49F8";
const answer = {
  answer: "Slate", abstain: false,
  findings: [{text: "Slate", citations: [{source: item.sources[0], quote: "Slate"}]}]
};
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const runNode = (args, options = {}) => spawnSync(process.execPath, args, {encoding: "utf8", timeout: 20000, ...options});

// Replace the child-process API before the runner module imports it. The fixture
// fails closed on any unexpected command and never launches a provider process.
function simulatedRun(t, mode, arms, track = "frozen") {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "veritas-eval-test-"));
  t.after(() => fs.rmSync(base, {recursive: true, force: true}));
  const shim = path.join(base, "fixture.mjs");
  fs.writeFileSync(shim, `
    import cp from "node:child_process";
    import fs from "node:fs";
    import path from "node:path";
    import {syncBuiltinESMExports} from "node:module";
    const original = fs.readFileSync;
    fs.readFileSync = function(file, ...args) {
      if (String(file).includes("gold.json")) throw Error("Runner read examiner key");
      return original.call(this, file, ...args);
    };
    let n = 0;
    cp.spawnSync = function(command, args, options) {
      if (command !== "claude") throw Error("Unexpected child process");
      if (args[0] === "--version" || args[0] === "--help") {
        if (options.env?.ANTHROPIC_API_KEY || options.env?.EXAMINER_CANARY || !options.cwd)
          throw Error("Preflight inherited host state");
      }
      if (args[0] === "--version") return {status: 0, stdout: "unit-fixture"};
      if (args[0] === "--help") return {status: 0, stdout: "--bare --restricted --max-budget-usd --strict-mcp-config --permission-prompts --tools"};
      if (!args.includes("-p") || options.env.EXAMINER_CANARY || options.cwd === process.cwd())
        throw Error("Runner leaked host context");
      n++;
      const mode = ${JSON.stringify(mode)};
      if (mode === "fresh-context") {
        for (const dir of new Set([options.cwd, options.env.HOME, options.env.CLAUDE_CONFIG_DIR])) {
          fs.mkdirSync(dir, {recursive: true});
          fs.writeFileSync(path.join(dir, "prior-session-marker"), "fixture", {flag: "wx"});
        }
      }
      if (mode === "terminate" && n === 2) process.exit(75);
      const result = n === 1 && mode === "unparsed" ? "${secret}" : JSON.stringify(${JSON.stringify(answer)});
      const charge = mode === "oversized-first-call" ? (n === 1 ? 0.25 : 0.04) : 0.02;
      const events = [{type: "result", result, total_cost_usd: mode === "negative" ? -1 : charge}];
      if (mode !== "result-only") events.unshift({type: "assistant", message: {content: [{type: "text", text: result}]}});
      if (mode === "activation") events[0].message.content.push({type: "tool_use", name: "Skill", input: {skill: "veritas-research:research"}});
      return {stdout: events.map(e => JSON.stringify(e)).join("\\n"), status: 0, stderr: ""};
    };
    syncBuiltinESMExports();
  `);
  const out = path.join(base, "runs");
  const result = runNode(["--import", pathToFileURL(shim).href, path.join(repo, "evals/run.mjs"),
    "--arm", arms, "--case", item.id, "--track", track, "--execute", "--out", out,
    "--approved-usd", "2", "--model", "unit-fixture"],
  {env: {...process.env, ANTHROPIC_API_KEY: "synthetic", EXAMINER_CANARY: secret, TEMP: base, TMP: base, TMPDIR: base}});
  assert.ok(fs.existsSync(out), result.stderr);
  const dir = path.join(out, fs.readdirSync(out)[0]);
  return {result, dir, row: arm => read(path.join(dir, item.id + "_" + arm + "_0.json")),
    score: () => runNode([path.join(repo, "evals/score.mjs"), "score", dir])};
}

test("source packet publishes only id, title and text", t => {
  const doc = sources[item.sources[0]];
  doc.examiner = secret;
  t.after(() => { delete doc.examiner; });
  assert.ok(!JSON.stringify(taskPacket(item)).includes(secret));
});

test("malformed prior answer remains outside the fresh reviewer packet", t => {
  const run = simulatedRun(t, "unparsed", "F");
  assert.equal(run.result.status, 0, run.result.stderr);
  const calls = run.row("F").calls;
  assert.equal(calls.length, 3);
  assert.ok(!calls[1].prompt.includes(secret));
  const annotated = structuredClone(answer);
  annotated.findings[0].citations[0].private_note = secret;
  assert.ok(!JSON.stringify(reviewerClaims(annotated)).includes(secret));
});

test("researcher, reviewer and revision get separate empty working and config directories", t => {
  const run=simulatedRun(t,"fresh-context","F");
  assert.equal(run.result.status,0,run.result.stderr);
  assert.equal(run.row("F").status,"OK");
  assert.equal(run.row("F").calls.length,3);
});

test("abrupt exit preserves completed and outstanding calls and scoring denominators", t => {
  const run = simulatedRun(t, "terminate", "F,A");
  assert.equal(run.result.status, 75, run.result.stderr);
  const row = run.row("F");
  assert.equal(row.status, "IN_PROGRESS");
  assert.equal(row.calls.length, 2);
  assert.equal(row.calls[0].usd, 0.02);
  assert.equal(row.calls[1].usd, null);
  const score = run.score();
  assert.equal(score.status, 0, score.stderr);
  const result = JSON.parse(score.stdout);
  assert.equal(result.missing_trials, 1);
  assert.equal(result.unfinished_trials, 1);
  assert.equal(result.by_arm.F.short_answer_or_abstention.denominator, 1);
  assert.deepEqual(result.by_arm.F.billing, {reported_usd: 0.02, measured_calls: 1, unknown_calls: 1, total_usd: null});
});

test("result-only trigger response has no observed activation or tool count", t => {
  const run = simulatedRun(t, "result-only", "D", "trigger");
  assert.equal(run.result.status, 0, run.result.stderr);
  assert.equal(run.row("D").calls[0].activated, null);
  const summary = JSON.parse(run.score().stdout).by_arm.D;
  assert.equal(summary.missing_trigger_observations, 1);
  assert.equal(summary.operational.toolCalls.n, 0);
});

test("observed trigger activation and observed non-activation have eligible denominators", t => {
  for(const [mode,expected] of [["activation",true],["normal",false]]){
    const run=simulatedRun(t,mode,"D","trigger");
    assert.equal(run.row("D").calls[0].activated,expected);
    const summary=JSON.parse(run.score().stdout).by_arm.D;
    assert.equal(summary.activation_recall.denominator,1);
    assert.equal(summary.activation_recall.numerator,Number(expected));
    assert.equal(summary.activation_precision.denominator,Number(expected));
  }
});

test("later call ceilings adapt when the provider reports more than the first call allocation", t => {
  const run=simulatedRun(t,"oversized-first-call","F");
  assert.equal(run.result.status,2);
  const maxUsd=run.row("F").calls.map(c=>c.args[c.args.indexOf("--max-budget-usd")+1]);
  assert.deepEqual(maxUsd,["0.10","0.05","0.01"]);
  assert.equal(run.row("F").status,"FAILED");
});

test("negative billing stops the batch and leaves the unknown charge visible", t => {
  const run = simulatedRun(t, "negative", "A,B");
  assert.equal(run.result.status, 2);
  assert.equal(run.row("A").status, "FAILED");
  const result = JSON.parse(run.score().stdout);
  assert.equal(result.missing_trials, 1);
  assert.equal(result.by_arm.A.billing.unknown_calls, 1);
});

test("score rejects inconsistent planned counts and mixed run records", t => {
  const run = simulatedRun(t, "normal", "A");
  const planFile = path.join(run.dir, "plan.json");
  const plan = read(planFile);
  fs.writeFileSync(planFile, JSON.stringify({...plan, cases: 0}));
  assert.notEqual(run.score().status, 0);
  fs.writeFileSync(planFile, JSON.stringify(plan));
  fs.writeFileSync(path.join(run.dir, item.id + "_A_0.json"), JSON.stringify({...run.row("A"), run_id: "different-cohort"}));
  assert.notEqual(run.score().status, 0);
});

test("blind review rejects successful delivery grades on an independently keyed failed trial", t => {
  const run=simulatedRun(t,"negative","A");
  const out=path.join(run.dir,"blind"),script=path.join(repo,"evals/score.mjs");
  assert.equal(runNode([script,"blind",run.dir,out]).status,0);
  const sheet=read(path.join(out,"review-sheet.json"));
  const row=sheet.items[0];
  row.delivery_failed=false;
  row.usefulness=4;
  for(const k of Object.keys(rubrics))row[k]=[1,1];
  const sheets=["one","two"].map(reviewer=>{
    const file=path.join(out,reviewer+".json");
    fs.writeFileSync(file,JSON.stringify({...sheet,reviewer}));
    return file;
  });
  const review=runNode([script,"review",out,...sheets]);
  assert.notEqual(review.status,0);
  assert.match(review.stderr,/Failed delivery/);
});
