"use strict";
// node stress.cjs : review of the frozen controller. Frozen files are read, never changed.
const fs=require("node:fs"),vm=require("node:vm");
const sim=fs.readFileSync("simulator.js","utf8"), ctl=fs.readFileSync("controller.js","utf8");
const cases=JSON.parse(fs.readFileSync("holdout.json","utf8"));
// Dumb controller: same undo rule, ignores latency, tries the three repairs in a fixed order.
const dumb=`function createController(){const n={};let p=null;return s=>{
 if(p){const t=p;p=null;if(s[t].errorRate>0)return{target:t,type:"rollback"};}
 const c=Object.keys(s).filter(k=>s[k].errorRate>0&&(n[k]||0)<3).sort((a,b)=>(n[a]||0)-(n[b]||0))[0];
 if(!c)return null;const type=["restart","flush","failover"][n[c]||0];n[c]=(n[c]||0)+1;p=c;return{target:c,type};}}`;
function load(controller,edit=x=>x){
  const ctx=vm.createContext({window:{}}), src=edit(sim);
  vm.runInContext(controller,ctx);vm.runInContext(src,ctx);return ctx.window.Lazarus;
}
const swap=(a,b)=>s=>{if(s&&!s.includes(a))throw Error("pattern missing "+a);return s.replace(a,b)};
function measure(L){
  let correct=0,rec=0,rep=0,ticks=0,fi=0,rb=0;
  for(const c of cases){const s=L.run(c,"lazarus").score;correct+=s.correct;fi+=s.falseInterventions;rb+=s.rollbacks;
    if(c.faults.length&&!c.faults.some(f=>f.kind==="permanent")){rep++;if(!s.unresolved){rec++;ticks+=s.recoveryTicks}}}
  return {"correct %":+(correct/600).toFixed(1),recovered:rec+"/"+rep,"mean s":rec?+(ticks/rec).toFixed(2):null,"touched healthy":fi,undos:rb};
}
const worlds={
  "as built":s=>s,
  "all failures answer slowly (delays x2)":swap("Math.round(ms*","Math.round(2*ms*"),
  "all failures answer fast (delays halved)":swap("Math.round(ms*","Math.round(.5*ms*"),
  "healthy parts drop 1 request in 100":swap('healthy:[null,40,0,true]','healthy:[null,40,.01,true]'),
};
const table={};
for(const [name,edit] of Object.entries(worlds)){
  table["Lazarus | "+name]=measure(load(ctl,edit));
  table["Dumb    | "+name]=measure(load(dumb,edit));
}
console.table(table);
fs.writeFileSync("stress.json",JSON.stringify(table,null,2));
// Baseline in the same noisy world, so the comparison is fair.
const noisy=load(ctl,worlds["healthy parts drop 1 request in 100"]);
for(const p of ["restart","none"]) console.log(p,"noisy correct %",+(cases.reduce((n,c)=>n+noisy.run(c,p).score.correct,0)/600).toFixed(1));
