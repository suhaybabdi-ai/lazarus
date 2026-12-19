"use strict";
// Dumb baseline: same patience as a careful controller, but ignores latency and tries repairs in a fixed order.
// A part is "bad" if its ping fails twice running, or its mean error rate over 3 readings is above 8%.
function createDumbController() {
  const history = {}, tries = {};
  let pending = null, wait = 0;
  const bad = k => {
    const h = history[k].slice(-3);
    if (h.length < 3) return false;
    return h.slice(-2).every(s => !s.ping) || h.reduce((n, s) => n + s.errorRate, 0) / 3 > 0.08;
  };
  return function decide(symptoms) {
    for (const k of Object.keys(symptoms)) (history[k] ||= []).push(symptoms[k]);
    if (pending) {
      if (--wait > 0) return null;
      const k = pending; pending = null;
      if (bad(k)) { history[k] = []; return { target: k, type: "rollback" }; }
    }
    const k = Object.keys(symptoms).filter(k => bad(k) && (tries[k] || 0) < 3)
      .sort((a, b) => (tries[a] || 0) - (tries[b] || 0))[0];
    if (!k) return null;
    const type = ["restart", "flush", "failover"][tries[k] || 0];
    tries[k] = (tries[k] || 0) + 1;
    pending = k; wait = 3; history[k] = [];
    return { target: k, type };
  };
}
if (typeof module !== "undefined") module.exports = createDumbController;
