"use strict";
const Lazarus = (() => {
  const factory = typeof module === "undefined" ? createController : require("./controller.js");
  const dumb = typeof module === "undefined" ? createDumbController : require("./baseline.js");
  const targets = ["api","cache","db"];
  // [repair, typical latency, probability of local response failure, ping]
  const modes = {
    healthy:[null,40,0,true], hang:["restart",720,1,false],
    stale:["flush",65,.5,false], silent:["flush",40,.7,true],
    slow:["restart",340,.35,true], outage:["failover",780,1,false],
    permanent:[null,780,1,false]
  };
  function validate({id,seed,faults,noise,spikes}) {
    if (!Number.isFinite(noise) || noise<0 || noise>.03 || !Number.isFinite(spikes) || spikes<0 || spikes>.05 || typeof id !== "string" || !id || !Number.isSafeInteger(seed) ||
        !Array.isArray(faults) || ![0,2].includes(faults.length) ||
        new Set(faults.map(f=>f.target)).size !== faults.length ||
        faults.some(f=>!targets.includes(f.target) || !Object.hasOwn(modes,f.kind) || f.kind==="healthy"))
      throw Error("Invalid trial "+id);
  }
  function run(scenario,policy) {
    validate(scenario);
    const decide = policy==="lazarus" ? factory() : policy==="dumb" ? dumb() : null;
    if (!["none","restart","lazarus","dumb"].includes(policy)) throw Error("Unknown policy");
    let seed=scenario.seed>>>0;
    const random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
    const state={api:"healthy",cache:"healthy",db:"healthy"}, undo={}, frames=[];
    let correct=0, streak=0, rollbacks=0, falseInterventions=0;
    for(let tick=0;tick<30;tick++) {
      if(tick===5) for(const f of scenario.faults) state[f.target]=f.kind;
      const symptoms={}, ok=Array(100).fill(true);
      for(const target of targets) {
        const [,ms,baseLoss,ping]=modes[state[target]];
        const healthy=state[target]==="healthy";
        const loss=healthy ? scenario.noise : baseLoss;
        const spike=random()<scenario.spikes, spikeMs=150+750*random();
        const latencyMs=Math.round(healthy && spike ? spikeMs : ms*(.85+.3*random()));
        let errors=0;
        // Draw the same number of samples regardless of prior failures.
        for(let i=0;i<100;i++) if(random()<loss) { ok[i]=false; errors++; }
        symptoms[target]=Object.freeze({latencyMs,errorRate:errors/100,ping});
      }
      Object.freeze(symptoms);
      const count=ok.filter(Boolean).length;
      if(tick>=5) streak=targets.every(t=>state[t]==="healthy")?streak+1:0;
      const action=decide ? decide(symptoms) : policy==="restart" && tick>=5 && tick<=7 ?
        {type:"restart",target:targets[tick-5]} : null;
      let event=tick<5?"normal":tick===5?"incident":"observe";
      if(action) {
        const {target,type}=action;
        if(!targets.includes(target)) throw Error("Invalid target");
        if(type==="rollback") {
          if(!Object.hasOwn(undo,target)) throw Error("No snapshot");
          state[target]=undo[target];
          delete undo[target];
          rollbacks++;
          event="rollback";
        } else {
          if(!["restart","flush","failover"].includes(type)) throw Error("Invalid action");
          undo[target]=state[target];
          if(state[target]==="healthy") falseInterventions++;
          if(modes[state[target]][0]===type) state[target]="healthy";
          else if(type==="failover") state[target]="permanent"; // unavailable standby until rollback
          if(tick!==5) event="repair";
        }
      }
      frames.push({tick,symptoms,correct:count,total:100,action,event});
      if(tick>=5) { correct+=count;  }
    }
    return {policy,frames,score:{correct,total:2500,recoveryTicks:streak>0?25-streak:null,
      rollbacks,falseInterventions,recovered:streak>0,unresolved:streak===0}};
  }
  return {run,validate,compare:s=>["lazarus","dumb","restart","none"].map(p=>run(s,p))};
})();
if(typeof module!=="undefined") module.exports=Lazarus;
else window.Lazarus=Lazarus;


