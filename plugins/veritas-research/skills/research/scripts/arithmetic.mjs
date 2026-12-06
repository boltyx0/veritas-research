const decimalPattern = /^(-?)(\d{1,25})(?:\.(\d{1,12}))?$/;
function decimal(s) {
  const m = decimalPattern.exec(s);
  if (typeof s!=="string" || !m) throw Error("Expected bounded decimal");
  return [BigInt(m[1] + m[2] + (m[3] ?? "")), 10n ** BigInt(m[3]?.length ?? 0)];
}
function day(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error("Expected calendar date");
  const t = new Date(s+"T00:00:00Z");
  if (t.toISOString().slice(0,10) !== s) throw Error("Invalid date");
  return t.getTime()/86400000;
}
export {day};
const add = ([a,b],[c,d])=>[a*d+b*c,b*d];
const sub = ([a,b],[c,d])=>[a*d-b*c,b*d];
const mul = ([a,b],[c,d])=>[a*c,b*d];
const div = ([a,b],[c,d])=>[a*d,b*c];
function rounded([a,b],places) {
  if (!b) throw Error("Zero denominator");
  const negative = (a<0n)!==(b<0n);
  const den = b<0n?-b:b;
  const scaled = (a<0n?-a:a)*10n**BigInt(places);
  const n = scaled/den + (scaled%den*2n>=den?1n:0n);
  const digits = n.toString().padStart(places+1,"0");
  return (negative && n?"-":"")+(places?digits.slice(0,-places)+"."+digits.slice(-places):digits);
}
export function calculate(c) {
  const {op,inputs,unit,places} = c;
  if (!Number.isSafeInteger(places) || places<0 || places>12) throw Error("Invalid rounding precision");
  if (op!=="fx" && c.rate_date!=null) throw Error("Rate date is only valid for FX");
  if (!Array.isArray(inputs) || !inputs.length || inputs.length>64) throw Error("Invalid input count");
  if (!["sum","mean"].includes(op) && inputs.length!==2) throw Error("Two inputs required");
  const [a,b] = inputs;
  const same = inputs.every(x=>x.unit===a.unit);
  if (op==="days_between") {
    if (places!==0 || unit!=="days" || !same || a.unit!=="date") throw Error("Date units");
    return String(day(b.value)-day(a.value));
  }
  const values = inputs.map(x=>decimal(x.value));
  const [x,y] = values;
  let r;
  switch(op) {
    case "sum": case "mean": case "difference":
      if (!same || unit!==a.unit) throw Error("Incompatible units");
      r = op==="difference"?sub(x,y):values.reduce(add,[0n,1n]);
      if (op==="mean") r=div(r,[BigInt(values.length),1n]);
      break;
    case "product":
      if (unit!==a.unit+"*"+b.unit) throw Error("Product units");
      r=mul(x,y); break;
    case "convert": case "fx":
      if (b.unit!==unit+"/"+a.unit) throw Error("Conversion rate units");
      if (op==="fx") {
        day(c.rate_date);
        if (y[0]<=0n) throw Error("FX rate must be positive");
      }
      r=mul(x,y); break;
    case "percent": case "percent_change": case "ratio":
      if (!same || unit!==(op==="ratio"?"ratio":"%")) throw Error("Ratio units");
      r=op==="percent_change"?div(sub(y,x),x):div(x,y);
      if (op!=="ratio") r=mul(r,[100n,1n]);
      break;
    case "percentage_points":
      if (!same || a.unit!=="%" || unit!=="pp") throw Error("Percentage point units");
      r=sub(y,x); break;
    default: throw Error("Unknown operation");
  }
  return rounded(r,places);
}
