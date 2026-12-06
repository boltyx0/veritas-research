// Observe a single runner from a separate process, including exits that bypass JavaScript handlers.
import fs from "node:fs";
import path from "node:path";
import {randomUUID,createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";

const args = process.argv.slice(2);
if (!(args.length === 1 && args[0] === "diagnose") &&
    !(args.length === 3 && ["run","run-host"].includes(args[0]) && args[1] === "standard-product" && args[2] === "--included-only")) {
  throw Error("Use diagnose | run or run-host standard-product --included-only");
}
const attempt = path.resolve(".runs", "observed", randomUUID());
fs.mkdirSync(attempt, {recursive: true, mode: 0o700});
fs.writeSync(2, "Process receipt directory: " + attempt + "\n");
const started = new Date().toISOString();
const runner = fileURLToPath(new URL("./run.mjs", import.meta.url));
const child = spawn(process.execPath, [runner, ...args], {cwd: attempt, stdio: "inherit", windowsHide: true});
let spawnError = null;
child.on("error", error => { spawnError = error.code ?? error.message; });
const {code, signal} = await new Promise(resolve => child.once("close", (code, signal) => resolve({code, signal})));
// A clean process exit alone cannot establish a successful diagnostic or qualification.
let confirmed = false;
if (code === 0 && !signal && !spawnError) {
  const base = path.join(attempt, ".runs", "native");
  try {
    const ids = fs.readdirSync(base);
    if (ids.length === 1) {
      const diagnostic = args[0] === "diagnose";
      const file = path.join(base, ids[0], diagnostic ? "diagnostics.json" : "outcome.json");
      const result = JSON.parse(fs.readFileSync(file, "utf8"));
      confirmed = diagnostic ? result.tls?.ok === true :
        result.case_id === args[1] && result.result === "VERIFIED" && result.exit === 0 && result.started_model_process === true;
      if(confirmed && args[0]==="run-host"){
        const report=JSON.parse(fs.readFileSync(path.join(base,ids[0],"runner-report.json"),"utf8"));
        const answer=path.join(base,ids[0],"validated","answer.txt");
        confirmed=report.status==="VERIFIED" && report.delivered_file===answer &&
          report.coverage?.answer_sha256===createHash("sha256").update(fs.readFileSync(answer)).digest("hex");
      }
    }
  } catch (error) {
    fs.writeSync(2, "Cannot verify terminal receipt: " + error.message + "\n");
  }
}
const receipt = {started, ended: new Date().toISOString(), executable: process.execPath, args, pid: child.pid ?? null,
  exit: code, windows_exit_hex: process.platform === "win32" && code !== null ? "0x" + (code >>> 0).toString(16).padStart(8, "0") : null,
  signal, spawn_error: spawnError, successful_receipt_confirmed: confirmed};
fs.writeFileSync(path.join(attempt, "runner-exit.json"), JSON.stringify(receipt, null, 2) + "\n", {flag: "wx", mode: 0o600});
fs.writeSync(2, "Runner exit: " + (receipt.windows_exit_hex ?? code ?? signal ?? spawnError) + ". Process receipt: " + attempt + "\n");
if (code === 0 && !confirmed) fs.writeSync(2, "Missing or incomplete success receipt.\n");
process.exitCode = confirmed ? 0 : 2;
