"use strict";
// node build.cjs : inline scored results and opened holdouts into lazarus.html
const fs=require("node:fs"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const raw=fs.readFileSync("holdout.json"), sha=crypto.createHash("sha256").update(raw).digest("hex");
const scores=fs.readFileSync("scores.json","utf8");
assert.equal(sha,JSON.parse(scores).sha256,"holdout differs from what was scored");
const fill={__RESULTS__:fs.readFileSync("results.js","utf8").trim(),__CASES__:raw.toString("utf8").replace(/</g,"\\u003c"),
  __SCORES__:scores.trim(),__CAVEAT__:fs.readFileSync("caveat.txt","utf8").trim(),__SHA__:sha};
let html=fs.readFileSync("template.html","utf8");
for(const [k,v] of Object.entries(fill)) html=html.replace(k,()=>v);
fs.writeFileSync("lazarus.html",html);
console.log("lazarus.html",html.length,"bytes");
