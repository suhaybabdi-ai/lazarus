"use strict";
// node stress.cjs : review after scoring. Frozen files are read, never changed. Exploratory, not a sealed score.
const fs=require("node:fs"),vm=require("node:vm");
const sim=fs.readFileSync("simulator.js","utf8"), ctl=fs.readFileSync("controller.js","utf8"), base=fs.readFileSync("baseline.js","utf8");
const cases=JSON.parse(fs.readFileSync("holdout.json","utf8"));
const swap=(a,b)=>s=>{if(!s.includes(a))throw Error("pattern missing "+a);return s.split(a).join(b)};
// My sealed-run baseline waited for 3 readings and 3 ticks; Lazarus needs 2. This one is matched to 2.
const quick=swap("h.length < 3","h.length < 2")(swap("wait = 3","wait = 2")(swap("slice(-3)","slice(-2)")(swap("reduce((n, s) => n + s.errorRate, 0) / 3 > 0.08","reduce((n, s) => n + s.errorRate, 0) / 2 >= 0.15")(base))));
function load(edit=x=>x,dumbSrc=base){
  const ctx=vm.createContext({window:{}});
  for(const src of [ctl,dumbSrc,edit(sim)]) vm.runInContext(src,ctx);
  return ctx.window.Lazarus;
}
function measure(L,policy,set=cases){
  let correct=0,rec=0,n=0,needless=0,undos=0,ticks=0;
  for(const c of set){const s=L.run(c,policy).score;correct+=s.correct;needless+=s.falseInterventions;undos+=s.rollbacks;
    if(c.faults.length&&!c.faults.some(f=>f.kind==="permanent")){n++;if(s.recovered){rec++;ticks+=s.recoveryTicks}}}
  return {"correct %":+(correct/(25*set.length)).toFixed(1),recovered:rec+"/"+n,"mean ticks":rec?+(ticks/rec).toFixed(1):null,needless,undos};
}
const table={};
const worlds={
  "as scored":[x=>x,cases],
  "delays x2 on broken parts":[swap("ms*(.85","2*ms*(.85"),cases],
  "delays halved on broken parts":[swap("ms*(.85",".5*ms*(.85"),cases],
  "noise 8%":[swap("noise>.03","noise>1"),cases.map(c=>({...c,noise:.08}))],
  "noise 15%":[swap("noise>.03","noise>1"),cases.map(c=>({...c,noise:.15}))],
  "weak faults (lose 12% to 25%)":[s=>swap('720,1,false','720,.2,false')(swap('65,.5,false','65,.15,false')(swap('40,.7,true','40,.25,true')(swap('340,.35,true','340,.12,true')(swap('outage:["failover",780,1','outage:["failover",780,.2')(s))))),cases],
};
for(const [name,[edit,set]] of Object.entries(worlds)){
  const L=load(edit), Q=load(edit,quick);
  table["Lazarus | "+name]=measure(L,"lazarus",set);
  table["Dumb    | "+name]=measure(L,"dumb",set);
  table["Dumb-2  | "+name]=measure(Q,"dumb",set);
}
console.table(table);
fs.writeFileSync("stress.json",JSON.stringify(table,null,2));
