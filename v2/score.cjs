"use strict";
// node score.cjs <sealed-json-path> <published-sha256>
const fs=require("node:fs"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const [path,expected]=process.argv.slice(2);
const manifest=JSON.parse(fs.readFileSync("freeze.json","utf8").replace(/^\uFEFF/,""));
for(const [name,sha] of Object.entries(manifest)) assert.equal(hash(fs.readFileSync(name)),sha);
const raw=fs.readFileSync(path);
assert.equal(hash(raw),expected.toLowerCase(),"Sealed bytes differ");
const cases=JSON.parse(raw.toString("utf8").replace(/^\uFEFF/,""));
const L=require("./simulator.js");
assert(Array.isArray(cases)&&cases.length);
cases.forEach(L.validate);
assert.equal(new Set(cases.map(s=>s.id)).size,cases.length);
assert(cases.some(s=>!s.faults.length)&&cases.some(s=>s.faults.some(f=>f.kind==="permanent")));
fs.writeFileSync("scoring.lock",hash(raw),{flag:"wx"});
const results=cases.map(s=>({id:s.id,runs:L.compare(s)}));
fs.writeFileSync("results.js","window.LAZARUS_RESULTS = "+JSON.stringify(results).replace(/</g,"\\u003c")+";\n",{flag:"wx"});
const totals=results[0].runs.map(({policy},i)=>{
 const rows=results.map(s=>s.runs[i].score);
 const sum=k=>rows.reduce((n,s)=>n+Number(s[k]),0);
 const resolved=rows.filter(s=>!s.unresolved);
 const clean=rows.filter((_,j)=>!cases[j].faults.length);
 return {policy,recovered:resolved.length,cleanCases:clean.length,cleanRecovered:clean.filter(s=>s.recovered).length,cleanInterventions:clean.reduce((n,s)=>n+s.falseInterventions,0),correct:sum("correct"),total:sum("total"),meanRecoveryTicksResolvedIncludingClean:resolved.length?sum("recoveryTicks")/resolved.length:null,rollbacks:sum("rollbacks"),falseInterventions:sum("falseInterventions"),unresolved:sum("unresolved")};
});
const [a,b]=totals;
const clearlyBeatsDumb=a.falseInterventions<=b.falseInterventions && ((a.correct-b.correct)*20>=a.total || a.recovered-b.recovered>=2);
const report={clearlyBeatsDumb,sha256:hash(raw),trials:cases.length,totals,beatsRestart:totals[0].correct>totals[1].correct};
fs.writeFileSync("scores.json",JSON.stringify(report,null,2),{flag:"wx"});
console.log(report);

