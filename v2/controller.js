"use strict";
function createController() {
  const memory = new Map();
  return function decide(symptoms) {
    const choices=[];
    for(const [target,{errorRate,latencyMs}] of Object.entries(symptoms)) {
      if(!memory.has(target)) memory.set(target,{loss:[],tried:[],pending:false,good:0});
      const m=memory.get(target);
      // A single slow probe or isolated burst is insufficient.
      if(errorRate<.15) {
        m.loss=[];
        if(++m.good>=2) { m.pending=false; m.tried=[]; }
        continue;
      }
      m.good=0;
      m.loss.push({errorRate,latencyMs});
      if(m.loss.length<2) continue;
      if(m.pending) {
        choices.push({target,type:"rollback",priority:2});
        continue;
      }
      const avg=k=>m.loss.reduce((sum,row)=>sum+row[k],0)/m.loss.length;
      const ms=avg("latencyMs");
      const order=ms<150 ? ["flush","restart","failover"] :
        ms>=750 ? ["failover","restart","flush"] : ["restart","failover","flush"];
      const type=order.find(x=>!m.tried.includes(x));
      if(type) choices.push({target,type,priority:avg("errorRate")});
    }
    if(!choices.length) return null;
    const {target,type}=choices.sort((a,b)=>b.priority-a.priority)[0];
    const m=memory.get(target);
    m.pending=type!=="rollback";
    if(m.pending) { m.tried.push(type); m.loss=[]; }
    else m.loss=[]; // Recheck the restored target before another repair.
    return {target,type};
  };
}
if(typeof module!=="undefined") module.exports=createController;
