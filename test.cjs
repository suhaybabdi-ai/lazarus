"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const L=require("./simulator.js");
const sample=(a,b,seed=7)=>({id:"public",seed,faults:a?[{target:"db",kind:a},{target:"cache",kind:b}]:[]});
const clean=L.compare(sample());
assert.deepEqual(clean.map(r=>r.score.falseInterventions),[0,3,0]);
assert(clean.every(r=>r.score.correct===2500 && r.score.recoveryTicks===0));
const scene=sample("silent","slow");
const runs=L.compare(scene);
assert.deepEqual(runs,L.compare(scene));
assert.deepEqual(runs.map(r=>r.score.recoveryTicks),[2,null,null]);
assert.deepEqual(runs[0].frames[5].action,{target:"db",type:"flush"});
assert.equal(runs[0].frames[5].symptoms.db.ping,true);
assert.equal(runs[0].frames[6].action.target,"cache");
assert.deepEqual(runs.map(r=>r.frames[5].symptoms),Array(3).fill(runs[0].frames[5].symptoms));
assert(runs[0].score.correct>runs[1].score.correct);
assert.throws(()=>L.run(sample("evil","slow"),"none"));
const kinds=["hang","slow","outage","permanent","stale","silent"];
let n=0,restored=0;
for(const a of kinds) for(const b of kinds) for(let seed=0;seed<10;seed++) {
 const r=L.run(sample(a,b,seed),"lazarus");
 assert.equal(r.score.unresolved,[a,b].includes("permanent"));
 assert.equal(r.score.falseInterventions,0);
 assert.equal(r.score.correct,r.frames.slice(5).reduce((s,f)=>s+f.correct,0));
 for(const f of r.frames) {
   assert(Object.isFrozen(f.symptoms));
   assert.deepEqual(Object.keys(f.symptoms),["api","cache","db"]);
   for(const p of Object.values(f.symptoms)) {
     assert(Object.isFrozen(p));
     assert.deepEqual(Object.keys(p),["latencyMs","errorRate","ping"]);
   }
 }
 const failed=r.frames.find(f=>f.action?.target==="db" && f.action.type==="failover");
 if(a==="hang" && failed) {
   assert.deepEqual(r.frames[failed.tick+1].action,{type:"rollback",target:"db"});
   assert.equal(r.frames[29].symptoms.db.errorRate,0);
   restored++;
 }
 n++;
}
assert(restored>0);
const ctx=vm.createContext({window:{}});
for(const file of ["controller.js","simulator.js"]) vm.runInContext(fs.readFileSync(file,"utf8"),ctx);
assert.equal(JSON.stringify(ctx.window.Lazarus.compare(scene)),JSON.stringify(runs));
console.log("PASS: clean controls, lying ping, placement, seeded parity, frozen probes, browser script parity.");
console.log("PASS:",n,"public development cases,",restored,"failed db failovers recovered via rollback.");
console.log("Public example only:",runs.map(r=>[r.policy,r.score.correct]));

