import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

export const tasks = JSON.parse(readFileSync(new URL("./live-tasks.json", import.meta.url), "utf8"));
export function livePacket(id, cutoff) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(cutoff ?? "") ||
      !Number.isFinite(Date.parse(cutoff)) || new Date(cutoff).toISOString().replace(".000Z", "Z") !== cutoff) {
    throw Error("Supply a valid UTC cutoff with whole seconds");
  }
  const task = tasks.find(row => row.id === id);
  if (!task) throw Error("Unknown live task");
  const prompt = {id, cutoff_utc: cutoff, question: task.question};
  return {...prompt, prompt_sha256: createHash("sha256").update(JSON.stringify(prompt)).digest("hex")};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, cutoff] = process.argv.slice(2);
  console.log(JSON.stringify(livePacket(id, cutoff), null, 2));
}
