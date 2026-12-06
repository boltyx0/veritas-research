import {read} from "./protocol.mjs";
const [id,cutoff]=process.argv.slice(2);
const c=read("live.json").find(x=>x.id===id);
if(!c || !/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\dZ$/.test(cutoff??"") ||
  new Date(cutoff).toISOString().replace(".000Z","Z")!==cutoff)throw Error("Use live-ID UTC-cutoff e.g. 2026-12-06T12:00:00Z");
console.log(JSON.stringify({question:c.question,cutoff_utc:cutoff},null,2));
