import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath, pathToFileURL} from "node:url";

const runner = fileURLToPath(new URL("../qualification/native/run.mjs", import.meta.url));

// Exercise the real CLI entry point. Substitute only external process and TLS calls.
function probe(t, command, fault) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veritas-preflight-"));
  t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
  const shim = path.join(cwd, "preload.mjs");
  fs.writeFileSync(shim, `
    import cp from "node:child_process";
    import tls from "node:tls";
    import {EventEmitter} from "node:events";
    import {syncBuiltinESMExports} from "node:module";
    const fault = ${JSON.stringify(fault)};
    cp.spawn = () => { throw Error("Inference forbidden in test"); };
    cp.spawnSync = (exe, args) => {
      if (exe !== "claude" || !["auth", "--help", "--version"].includes(args[0])) throw Error("Unexpected command");
      if (fault === "abrupt" && args[0] === "auth") process.exit(86);
      if (fault === "child" && args[0] === "--version") return {status: 0xc0000409, stdout: "", stderr: ""};
      if (args[0] === "auth") return {status: 0, stdout: '{"loggedIn":true,"authMethod":"claude.ai","apiProvider":"firstParty"}'};
      if (args[0] === "--help") return {status: 0, stdout: "--restricted --tools --strict-mcp-config --permission-prompts --output-format --plugin-dir"};
      return {status: 0, stdout: "fixture"};
    };
    tls.connect = () => {
      const socket = new EventEmitter();
      socket.setTimeout = socket.destroy = () => {};
      process.nextTick(() => socket.emit("secureConnect"));
      return socket;
    };
    syncBuiltinESMExports();
  `);
  const r = spawnSync(process.execPath, ["--import", pathToFileURL(shim).href, runner, ...command], {cwd, encoding: "utf8", timeout: 10000});
  assert.ifError(r.error);
  const base = path.join(cwd, ".runs/native");
  const dirs = fs.readdirSync(base);
  assert.equal(dirs.length, 1);
  const dir = path.join(base, dirs[0]);
  return {r, dir, read: name => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"))};
}

test("product dispatch identifies the run before abrupt termination during the first native probe", t => {
  const {r, dir} = probe(t, ["run", "standard-product", "--included-only"], "abrupt");
  assert.equal(r.status, 86);
  assert.ok(r.stderr.includes(dir), "startup diagnostic must survive abrupt termination");
  const log = fs.readFileSync(path.join(dir, "preflight.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
  assert.equal(log[0].case_id, "standard-product");
  assert.equal(log.at(-1).stage, "auth");
  assert.equal(log.at(-1).event, "start");
  assert.ok(log[0].pid > 0);
  assert.equal(fs.existsSync(path.join(dir, "outcome.json")), false);
});

test("an abnormal native metadata exit blocks qualification and preserves the child exit code", t => {
  const {r, read} = probe(t, ["run", "standard-product", "--included-only"], "child");
  assert.equal(r.status, 2);
  const failure = read("outcome.json");
  assert.equal(failure.status, "BLOCKED");
  assert.equal(failure.started_model_process, false);
  assert.equal(failure.model_calls_initiated, 0);
  assert.equal(failure.stage, "version");
  assert.equal(failure.native_exit >>> 0, 0xc0000409);
  assert.match(r.stderr, /0xc0000409/i);
});

test("diagnose completes preflight and prints the matching persisted diagnostic", t => {
  const {r, dir, read} = probe(t, ["diagnose"], null);
  assert.equal(r.status, 0);
  const {directory, ...diagnostic} = JSON.parse(r.stdout);
  assert.equal(directory, dir);
  assert.deepEqual(diagnostic, read("diagnostics.json"));
  assert.equal(diagnostic.tls.code, "TLS_CONNECTED");
  const log = fs.readFileSync(path.join(dir, "preflight.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
  assert.deepEqual(log.filter(row => row.event === "end").map(row => row.stage), ["auth", "help", "version", "tls"]);
});

for (const code of [0, -1073740791]) {
  test("observer rejects a silent runner exit without a receipt (exit " + code + ")",
  {skip: code < 0 && process.platform !== "win32"}, t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "veritas-observer-"));
    t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
    const shim = path.join(cwd, "stop.mjs");
    // Synthetic exit value only. This exercises the OS process boundary without causing a crash.
    fs.writeFileSync(shim, `import cp from "node:child_process";
      import {syncBuiltinESMExports} from "node:module";
      cp.spawnSync = () => process.exit(${code});
      syncBuiltinESMExports();`);
    const observer = path.join(path.dirname(runner), "run-observed.mjs");
    const r = spawnSync(process.execPath, [observer, "diagnose"], {
      cwd, encoding: "utf8", timeout: 15000, env: {...process.env, NODE_OPTIONS: "--import=" + pathToFileURL(shim).href}
    });
    assert.ifError(r.error);
    assert.equal(r.status, 2, r.stderr);
    const base = path.join(cwd, ".runs/observed");
    const [id] = fs.readdirSync(base);
    const receipt = JSON.parse(fs.readFileSync(path.join(base, id, "runner-exit.json"), "utf8").replace(/^\uFEFF/, ""));
    if (process.platform === "win32") assert.equal(receipt.windows_exit_hex, code ? "0xc0000409" : "0x00000000");
    assert.equal(receipt.exit >>> 0, code >>> 0);
    assert.equal(receipt.successful_receipt_confirmed, false);
    assert.deepEqual(receipt.args, ["diagnose"]);
    assert.match(r.stderr, /Native diagnose preflight/);
  });
}
