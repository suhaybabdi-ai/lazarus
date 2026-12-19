"use strict";
const assert=require("node:assert/strict"), L=require("./simulator.js"),fs=require("node:fs"),vm=require("node:vm");
const clean={id:"public",seed:17,noise:.03,spikes:.05,faults:[]};
const controls=L.compare(clean);
assert.deepEqual(controls.map(r=>r.policy),["lazarus","dumb","restart","none"]);
assert.deepEqual(controls.map(r=>r.score.falseInterventions),[0,0,3,0]);
assert(controls.every(r=>r.score.recovered && r.score.correct<2500 && r.score.correct===controls[0].score.correct));
assert.throws(()=>L.validate({...clean,noise:.031}));
assert.throws(()=>L.validate({...clean,spikes:-1}));
const decide=require("./controller.js")();
const call=e=>decide({api:{latencyMs:800,errorRate:.02,ping:true},db:{latencyMs:40,errorRate:e,ping:true}});
assert.equal(call(.8),null);
assert.equal(call(.01),null);
assert.equal(call(.8),null);
assert.deepEqual(call(.8),{target:"db",type:"flush"});
assert.equal(call(.8),null);
assert.deepEqual(call(.8),{target:"db",type:"rollback"});
const kinds=["slow","silent","hang","outage","stale","permanent"];
let n=0,undos=0;
for(const a of kinds) for(const b of kinds) for(let seed=0;seed<10;seed++){
 const s={...clean,seed,faults:[{target:"db",kind:a},{target:"cache",kind:b}]};
 const r=L.run(s,"lazarus");
 assert.equal(r.score.recovered,![a,b].includes("permanent"));
 assert.equal(r.score.falseInterventions,0);
 assert.equal(r.frames[5].action,null);
 assert.equal(r.score.correct,r.frames.slice(5).reduce((sum,f)=>sum+f.correct,0));
 if(r.score.recovered) {
   assert(r.score.recoveryTicks>=3);
   undos+=r.score.rollbacks;
 }
 for(const f of r.frames){
   assert(Object.isFrozen(f.symptoms));
   assert.deepEqual(Object.keys(f.symptoms.db),["latencyMs","errorRate","ping"]);
 }
 n++;
}
assert(undos>0);
const ctx=vm.createContext({window:{}});
for(const f of ["controller.js","baseline.js","simulator.js"]) vm.runInContext(fs.readFileSync(f,"utf8"),ctx);
assert.equal(JSON.stringify(ctx.window.Lazarus.compare(clean)),JSON.stringify(controls));
const late=vm.createContext({window:{},createDumbController:()=>()=>null,createController:()=>{
 let i=-1;return ()=>++i===28?{target:"cache",type:"restart"}:i===29?{target:"db",type:"restart"}:null;
}});
vm.runInContext(fs.readFileSync("simulator.js","utf8"),late);
assert.equal(late.window.Lazarus.run({...clean,faults:["cache","db"].map(target=>({target,kind:"hang"}))},"lazarus").score.recovered,false);
console.log("PASS",n,"public noisy cases,",undos,"undos in recovered cases; clean controls, sustained evidence, browser parity, tick 29 boundary.");
