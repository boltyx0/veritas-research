import fs from "node:fs";
import {createHash} from "node:crypto";

export const sha = bytes => createHash("sha256").update(bytes).digest("hex");
export const utf8 = bytes => new TextDecoder("utf-8", {fatal:true, ignoreBOM:true}).decode(bytes);
export function localPath(file){
  if(typeof file!=="string" || /^[\\/]{2}/.test(file) || file.includes("\0"))throw Error("Expected a local filesystem path");
  return file;
}
export function boundedRead(file, cap = 2097152) {
  localPath(file);
  const before = fs.lstatSync(file);
  if (!before.isFile() || before.size > cap) throw Error("Expected bounded regular file");
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.dev !== before.dev || stat.ino !== before.ino || stat.size > cap)
      throw Error("Input file changed or exceeds size limit");
    const bytes = Buffer.alloc(stat.size);
    let read = 0;
    while (read < bytes.length) {
      const n = fs.readSync(fd, bytes, read, bytes.length - read);
      if (!n) throw Error("Truncated input");
      read += n;
    }
    if (fs.readSync(fd, Buffer.alloc(1), 0, 1) !== 0) throw Error("Input grew during read");
    return bytes;
  } finally { fs.closeSync(fd); }
}

// JSON.parse accepts duplicate keys. Inspect the validated token stream for ambiguity.
export function parse(text) {
  const data = JSON.parse(text);
  const stack = [];
  const tokens = /"(?:[^"\\]|\\.)*"|\{|\}|\[|\]|:/gs;
  let prev;
  for (const [token] of text.matchAll(tokens)) {
    if (token === "{") stack.push(new Set());
    if (token === "[") stack.push(null);
    if (stack.length > 64) throw Error("JSON nesting exceeds limit");
    if (token === "}" || token === "]") stack.pop();
    if (token === ":") {
      const key = JSON.parse(prev);
      if (stack.at(-1).has(key)) throw Error("Duplicate JSON key");
      stack.at(-1).add(key);
    }
    prev = token;
  }
  return data;
}
export const readJSON = file => parse(utf8(boundedRead(file)));
function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.keys(value).sort().map(k => [k, ordered(value[k])]));
  return value;
}
export const canonical = data => JSON.stringify(ordered(data), null, 2) + "\n";

export function assertSchema(value, schema, path = "$") {
  const fail = msg => { throw Error(path + " " + msg); };
  if ("const" in schema && value !== schema.const) fail("invalid version");
  if (schema.enum && !schema.enum.includes(value)) fail("unknown enumeration");
  if (!schema.type) return;
  const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  const accepted = [].concat(schema.type);
  if (!accepted.includes(type) && !(accepted.includes("integer") && Number.isSafeInteger(value)))
    fail("wrong type");
  if (type === "object") {
    for (const key of schema.required) if (!Object.hasOwn(value,key)) fail("missing " + key);
    for (const key of Object.keys(value)) {
      if (!Object.hasOwn(schema.properties,key)) fail("unexpected property");
      assertSchema(value[key],schema.properties[key],path+"."+key);
    }
  }
  if (type === "array") {
    if (value.length > schema.maxItems) fail("too many entries");
    if (value.length < schema.minItems) fail("too few entries");
    if (schema.uniqueItems && new Set(value).size !== value.length) fail("duplicate entries");
    value.forEach((v,i)=>assertSchema(v,schema.items,path+"["+i+"]"));
  }
  if (type === "number" && (!Number.isFinite(value) || value < schema.minimum || value > schema.maximum))
    fail("numeric range");
  if (type === "string" && (!value.trim() || (value.length > (schema.maxLength ?? Infinity) && [...value].length > schema.maxLength) ||
      (schema.pattern && !new RegExp(schema.pattern).test(value)))) fail("invalid string");
}
