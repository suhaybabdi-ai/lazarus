"use strict";
// Each invocation receives only the current probe readings.
function createController() {
  const tried = new Map();
  let pending = null;
  return function decide(symptoms) {
    if (pending) {
      const {target} = pending;
      pending = null;
      if (symptoms[target].errorRate > 0) return {target, type:"rollback"};
    }
    // Prioritise high loss, then give untouched services a turn.
    const candidates = Object.entries(symptoms)
      .filter(([key,s]) => s.errorRate > 0 && (tried.get(key)?.length ?? 0) < 2)
      .sort((a,b) => Number(tried.has(a[0])) - Number(tried.has(b[0])) || b[1].errorRate - a[1].errorRate);
    if (!candidates.length) return null;
    const [target,s] = candidates[0];
    const prior = tried.get(target) || [];
    const type = prior.length ? (prior[0] === "restart" ? "failover" : "restart") :
      s.latencyMs >= 750 ? "failover" :
      s.latencyMs > 150 ? "restart" : "flush";
    tried.set(target,[...prior,type]);
    pending = {target,type};
    return {target,type};
  };
}
if (typeof module !== "undefined") module.exports = createController;

