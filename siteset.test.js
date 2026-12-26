// Run: node siteset.test.js
const assert = require("node:assert");
const { sitesetMaths: m, sitesetRoundPoints: pts } = require("./siteset.js");
const r = Math.round;
const tray = m({ item:"tray", dir:"up", angle:45, offset:200, width:300, height:50 });
assert.deepStrictEqual([r(tray.marks), r(tray.vWidth), r(tray.run)], [283, 41, 200]);
const flat = m({ item:"tray", dir:"left", angle:45, offset:200, width:300, height:50 });
assert.deepStrictEqual([r(flat.marks), r(flat.vWidth)], [407, 249]);
const duct = m({ item:"rect", dir:"up", angle:45, offset:200, width:600, height:300 });
assert.deepStrictEqual([r(duct.marks), r(duct.vWidth)], [407, 249]);
const round = m({ item:"round", dir:"up", angle:30, offset:300, across:400, dia:315 });
assert.deepStrictEqual([r(round.R), r(round.marks), r(round.twist)], [500, 1084, 53]);
assert.strictEqual(r(pts(315, 45)[4].side), 130);
console.log("siteset: all checks passed");
