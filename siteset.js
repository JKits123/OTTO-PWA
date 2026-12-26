/* ---------- Site Sets: cut marks for stepping tray or duct up, down or across ----------
   Companion to the Duct Offset Calculator (which sizes the piece between two bought bends).
   Two bends of angle A move the run by R:
   - Tray up/down: V in the side walls + straight cut, both hinge on the base: marks = R / sin A.
   - Everything else: two V cuts hinged on OPPOSITE faces: marks = R / sin A + H * tan(A/2),
     where H is the size of the section in the direction of the bend.
   V width at the open face = 2 * H * tan(A/2). Sheet thickness is ignored. */

const SITESET_ANGLES = [30, 45, 60];

function sitesetMaths(o){
  const rad = o.angle * Math.PI/180, half = Math.tan(rad/2);
  const flatDir = o.dir === "left" || o.dir === "right";
  const H = o.item === "round" ? o.dia : flatDir ? o.width : o.height;
  const R = o.item === "round" && o.across > 0 ? Math.hypot(o.offset, o.across) : o.offset;
  const straight = o.item === "tray" && !flatDir;
  return {
    R, H, straight,
    marks: R/Math.sin(rad) + (straight ? 0 : H*half),
    vWidth: 2*H*half,
    run: R/Math.tan(rad),
    twist: o.item === "round" && o.across > 0 ? Math.atan2(o.across, o.offset)*180/Math.PI : 0
  };
}

/* Round duct: how far to cut each side of the mark, at points round from the hinge line. */
function sitesetRoundPoints(dia, angle){
  const half = Math.tan(angle*Math.PI/360);
  return [0,45,90,135,180].map(phi => ({
    phi,
    round: Math.PI*dia*phi/360,
    side: (dia/2)*half*(1 - Math.cos(phi*Math.PI/180))
  }));
}

if (typeof module !== "undefined") module.exports = { sitesetMaths, sitesetRoundPoints };

const SITESET = { item:"tray", dir:"up", angle:45 };

function sitesetField(id, label, ph){
  return `<div class="field" id="${id}Wrap"><label for="${id}">${label}</label>
    <input id="${id}" type="number" inputmode="decimal" min="0" placeholder="${ph}" oninput="calcSiteset()"></div>`;
}
function sitesetTabs(key, options){
  return `<div class="duct-shape-tabs">${options.map(([val,label]) =>
    `<button type="button" class="ds-tab" data-ss="${key}" data-val="${val}" onclick="sitesetPick('${key}','${val}')">${label}</button>`).join("")}</div>`;
}
function sitesetHTML(){
  return `
  <div class="offset-step-label">What are you setting?</div>
  ${sitesetTabs("item", [["tray","Cable tray"],["rect","Square / rect duct"],["round","Round duct"]])}
  <div class="offset-step-label">Which way? (looking along the run)</div>
  ${sitesetTabs("dir", [["up","⬆ Up"],["down","⬇ Down"],["left","⬅ Left"],["right","➡ Right"]])}
  <div class="offset-step-label">Bend angle</div>
  ${sitesetTabs("angle", SITESET_ANGLES.map(a => [a, a+"°"]))}
  <div class="form-grid">
    ${sitesetField("ssOffset", "How far to move (mm)", "200")}
    ${sitesetField("ssWidth", "Width (mm)", "300")}
    ${sitesetField("ssHeight", "Side wall / duct height (mm)", "50")}
    ${sitesetField("ssDia", "Diameter (mm)", "315")}
    ${sitesetField("ssAcross", "Also moving sideways (mm) - optional", "0")}
    ${sitesetField("ssSpace", "Room along the run (mm) - optional", "600")}
    ${sitesetField("ssFlange", "First mark to next flange or joint (mm) - optional", "500")}
  </div>
  <div id="ssOut" class="result muted">Enter the sizes to get your cut marks.</div>
  <details id="ssOrder" class="ss-order" hidden>
    <summary>📄 Send to a ductwork fabricator instead</summary>
    <div class="form-grid">
      ${[["ssJob","Job reference"],["ssLength","Overall length, joint to joint (mm)"],["ssMaterial","Material and thickness"],
         ["ssEnds","Flange / end type"],["ssPressure","Pressure class"],["ssLining","Insulation or lining"],["ssQty","Quantity"],["ssNotes","Notes"]]
        .map(([id,label]) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="text"></div>`).join("")}
    </div>
    <button type="button" class="ss-print" onclick="sitesetOrderSheet()">Make order sheet (print or save as PDF)</button>
  </details>`;
}
function sitesetInit(){ sitesetRefresh(); }
function sitesetPick(key, val){
  SITESET[key] = key === "angle" ? Number(val) : val;
  sitesetRefresh();
}
function sitesetRefresh(){
  document.querySelectorAll("[data-ss]").forEach(b =>
    b.classList.toggle("active", String(SITESET[b.dataset.ss]) === b.dataset.val));
  const round = SITESET.item === "round";
  const flatDir = SITESET.dir === "left" || SITESET.dir === "right";
  $("ssDiaWrap").hidden = !round;
  $("ssAcrossWrap").hidden = !round || flatDir;
  $("ssWidthWrap").hidden = round;
  $("ssHeightWrap").hidden = round;
  $("ssOrder").hidden = SITESET.item === "tray";
  calcSiteset();
}
function sitesetInputs(){
  return { item:SITESET.item, dir:SITESET.dir, angle:SITESET.angle,
    offset:n("ssOffset"), width:n("ssWidth"), height:n("ssHeight"), dia:n("ssDia"),
    across: $("ssAcrossWrap").hidden ? 0 : n("ssAcross"), space:n("ssSpace"), flange:n("ssFlange") };
}
function sitesetReady(o){
  if (!(o.offset > 0)) return false;
  if (o.item === "round") return o.dia > 0;
  return o.width > 0 && o.height > 0;
}

/* 3D pictures (not to scale). World axes: s along the run, up, depth (into the page = your LEFT
   looking along the run). Cross-section points are [up, depth]. */
function sitesetShape(o, m){
  const t = Math.tan(o.angle*Math.PI/360);
  const flat = o.dir === "left" || o.dir === "right";
  const sign = o.dir === "up" || o.dir === "left" ? 1 : -1;
  let pts, closed = true;
  if (o.item === "tray"){ pts = [[14,40],[-14,40],[-14,-40],[14,-40]]; closed = false; }
  else if (o.item === "rect") pts = [[28,38],[-28,38],[-28,-38],[28,-38]];
  else pts = Array.from({length:16}, (_,i) => [32*Math.cos(i*Math.PI/8), 32*Math.sin(i*Math.PI/8)]);
  const inPlane = p => sign*(flat ? p[1] : p[0]);
  const H = 2*Math.max(...pts.map(inPlane));
  const rad = o.angle*Math.PI/180, rise = 100, leg = rise/Math.sin(rad);
  const marks = leg + (m.straight ? 0 : H*t);
  return { t, flat, sign, pts, closed, inPlane, H, rad, rise, leg, marks };
}
const sitesetXY = (s, up, depth) => [s + depth*0.6, -up - depth*0.45];

function sitesetSvg(items, label){
  const all = items.flatMap(i => i.p);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const x0 = Math.min(...xs) - 30, y0 = Math.min(...ys) - 30;
  const w = Math.max(...xs) - x0 + 30, h = Math.max(...ys) - y0 + 24;
  const at = p => p.map(q => q.map(x => x.toFixed(1)).join(",")).join(" ");
  return `<svg viewBox="${x0} ${y0} ${w} ${h}" class="ss-3d" role="img" aria-label="${label}">${items.map(i =>
    i.text ? `<text x="${i.p[0][0]}" y="${i.p[0][1]}" font-size="${i.size || 15}" font-weight="700" fill="${i.fill}" stroke="#fff" stroke-width="3" paint-order="stroke" text-anchor="middle">${i.text}</text>`
    : i.line ? `<polyline points="${at(i.p)}" fill="none" stroke="${i.line}" stroke-width="${i.width}" stroke-linecap="round" ${i.dash ? 'stroke-dasharray="5 4"' : ""}/>`
    : `<polygon points="${at(i.p)}" fill="${i.fill}" fill-opacity="${i.opacity}" stroke="${i.stroke}" stroke-width="1" stroke-linejoin="round"/>`).join("")}</svg>`;
}
const sitesetPoly = (p, fill, opacity = 1, stroke = "#14532d") => ({ p, fill, opacity, stroke });

/* Faces of a tube following stations [s, move, lean], sorted far to near. */
function sitesetTube(g, stations, opacity){
  const place = (st, pt) => {
    const p = g.inPlane(pt), s = st[0] + st[2]*p, move = g.sign*(st[1] + p);
    return g.flat ? [s, pt[0], move] : [s, move, pt[1]];
  };
  const faces = [];
  const edges = g.closed ? g.pts.length : g.pts.length - 1;
  for (let k = 0; k < stations.length - 1; k++){
    for (let e = 0; e < edges; e++){
      const a = g.pts[e], b = g.pts[(e+1) % g.pts.length];
      const q = [place(stations[k],a), place(stations[k+1],a), place(stations[k+1],b), place(stations[k],b)];
      const mid = [(a[0]+b[0])/2, (a[1]+b[1])/2];
      const fill = mid[0] > Math.abs(mid[1])*0.7 ? "#bbf7d0" : mid[1] < 0 ? "#4ade80" : "#86efac";
      faces.push({ depth: q.reduce((n,v) => n + v[2] - v[1]*0.5, 0)/4, k, e,
        item: sitesetPoly(q.map(v => sitesetXY(...v)), fill, opacity) });
    }
  }
  return faces.sort((a,b) => b.depth - a.depth);
}

/* Picture 1: the straight length with what to cut marked on it. */
function sitesetCutPicture(o, m){
  const g = sitesetShape(o, m), c = [80, 80 + g.marks], end = c[1] + 80;
  const vAt = i => !m.straight || (o.dir === "up" ? i === 0 : i === 1);
  const halfW = (i, pt) => vAt(i) ? g.t*(i === 0 ? g.inPlane(pt) + g.H/2 : g.H/2 - g.inPlane(pt)) : 0;
  const xy = (s, pt) => sitesetXY(s, pt[0], pt[1]);
  const items = [];
  sitesetTube(g, [[0,0,0],[end,0,0]], 0.6).forEach(face => {
    items.push(face.item);
    const a = g.pts[face.e], b = g.pts[(face.e+1) % g.pts.length];
    c.forEach((at, i) => {
      const hingeSide = i === 0 ? -g.H/2 : g.H/2;
      const uncut = m.straight ? a[0] < 0 && b[0] < 0
        : Math.abs(g.inPlane(a) - hingeSide) < 0.1 && Math.abs(g.inPlane(b) - hingeSide) < 0.1;
      if (uncut) items.push({ p:[xy(at,a), xy(at,b)], line:"#1d4ed8", width:5 });
      else if (vAt(i)) items.push(sitesetPoly([xy(at - halfW(i,a), a), xy(at + halfW(i,a), a), xy(at + halfW(i,b), b), xy(at - halfW(i,b), b)], "#ef4444", 0.65, "#991b1b"));
      else items.push({ p:[xy(at,a), xy(at,b)], line:"#dc2626", width:4 });
    });
  });
  if (o.item === "round" && !m.straight) c.forEach((at, i) => {
    const pt = g.pts.reduce((x,y) => (i === 0 ? g.inPlane(y) < g.inPlane(x) : g.inPlane(y) > g.inPlane(x)) ? y : x);
    const p = xy(at, pt);
    items.push({ p:[p, [p[0]+0.1, p[1]]], line:"#1d4ed8", width:11 });
  });
  const top = Math.min(...items.flatMap(i => i.p.map(p => p[1])));
  c.forEach((at, i) => items.push({ p:[[at + 14, top - 12]], text:"CUT " + (i+1), fill:"#b91c1c" }));
  const base = Math.max(...items.flatMap(i => i.p.map(p => p[1]))) + 16;
  items.push({ p:[[c[0], base], [c[1], base]], line:"#0f172a", width:1.5 });
  c.forEach(at => items.push({ p:[[at, base-7], [at, base+7]], line:"#0f172a", width:1.5 }));
  items.push({ p:[[(c[0]+c[1])/2, base + 20]], text: Math.round(m.marks) + " mm", fill:"#0f172a", size:18 });
  return sitesetSvg(items, "Where to cut");
}

/* Picture 2: how it looks once bent, with the thing being avoided. */
function sitesetDonePicture(o, m){
  const g = sitesetShape(o, m);
  const x1 = 80, x2 = x1 + g.leg*Math.cos(g.rad), end = x2 + 110;
  const faces = sitesetTube(g, [[0,0,0],[x1,0,-g.t],[x2,g.rise,-g.t],[end,g.rise,0]], 1);
  const back = -(g.H/2 + 14), front = back - 34;  // behind the raised leg, against the movement
  const box = (s, move, q) => sitesetXY(...(g.flat ? [s, q, g.sign*move] : [s, g.sign*move, q]));
  const s0 = x2 + 30, s1 = x2 + 80, lo = g.rise + back, hi = g.rise + front, q = 55;
  const obstacle = [
    [box(s0,lo,-q), box(s1,lo,-q), box(s1,lo,q), box(s0,lo,q)],
    [box(s0,hi,-q), box(s1,hi,-q), box(s1,hi,q), box(s0,hi,q)],
    [box(s0,lo,-q), box(s0,hi,-q), box(s0,hi,q), box(s0,lo,q)],
    [box(s0,lo,-q), box(s1,lo,-q), box(s1,hi,-q), box(s0,hi,-q)]
  ].map(p => sitesetPoly(p, "#cbd5e1", 0.9, "#475569"));
  const tube = faces.map(f => f.item);
  const items = o.dir === "down" || o.dir === "left" ? [...tube, ...obstacle] : [...obstacle, ...tube];
  const name = g.flat ? "column / post" : "beam / steel";
  const low = Math.max(...obstacle.flatMap(i => i.p.map(p => p[1])));
  const high = Math.min(...obstacle.flatMap(i => i.p.map(p => p[1])));
  items.push({ p:[[box(s0+25, (lo+hi)/2, 0)[0], o.dir === "down" ? high - 6 : low + 16]], text:name, fill:"#334155", size:13 });
  return sitesetSvg(items, "Finished shape, " + o.dir);
}

function sitesetCuts(o, m){
  const mm = x => Math.round(x) + " mm";
  const v = `<strong>V ${mm(m.vWidth)} wide</strong> (${mm(m.vWidth/2)} each side of your mark)`;
  if (o.item === "tray" && m.straight){
    const vText = `Cut a V out of <strong>both side walls</strong>: ${v}. The wide end is at the top edge, the point is at the base. <strong>Don't cut the base</strong>: it folds there.`;
    const sText = "One straight cut down through <strong>both side walls</strong>. <strong>Don't cut the base</strong>: it folds there, and the cut opens up.";
    return o.dir === "up" ? [vText, sText] : [sText, vText];
  }
  const sides = { up:["top","bottom"], down:["bottom","top"], left:["left","right"], right:["right","left"] }[o.dir];
  return [0,1].map(i => {
    const inside = sides[i], outside = sides[1-i];
    const leave = `<strong>Leave the ${outside} uncut</strong>: it is the outside of this bend and folds there.`;
    if (o.item === "tray") return `Cut a V out of the base and the <strong>${inside}</strong> side wall (the inside of the bend): ${v} at the ${inside} wall, down to a point at the ${outside} wall. ${leave.replace(outside, outside + " wall")}`;
    if (o.item === "rect") return `Cut the V on the <strong>${inside}</strong> face (the inside of the bend): ${v}. Cut a strip that wide right across the ${inside}, then a V down each of the two next faces. ${leave.replace(outside, outside + " face")}`;
    return `Cut a wedge out, widest at the <strong>${inside}</strong> (the inside of the bend): ${v}, fading to nothing at the ${outside}. ${leave}`;
  });
}

function sitesetChecks(o, m){
  const out = [];
  if (o.space > 0){
    if (m.run <= o.space) out.push(`<span class="badge badge-good">Fits</span> The set uses about ${Math.round(m.run)} mm of your ${o.space} mm.`);
    else {
      const fits = SITESET_ANGLES.filter(a => m.R/Math.tan(a*Math.PI/180) <= o.space);
      out.push(`<span class="badge badge-bad">Won't fit</span> Needs about ${Math.round(m.run)} mm along the run. ${fits.length ? "Try " + fits[0] + "°." : "None of 30°, 45° or 60° fits: move further back or re-plan."}`);
    }
  }
  if (o.flange > 0){
    const reach = m.vWidth/2 + 50;
    if ([0, m.marks].some(at => Math.abs(o.flange - at) < reach))
      out.push(`<span class="badge badge-bad">Flange clash</span> A cut lands on or within 50 mm of that flange. Move your first mark.`);
    else if (o.flange > 0 && o.flange < m.marks)
      out.push(`<span class="badge badge-warn">Check</span> The flange sits between your two cuts.`);
  }
  return out.join("<br>");
}

function calcSiteset(){
  const o = sitesetInputs();
  if (!sitesetReady(o)){
    setResult("ssOut", `<span class="muted">Enter the sizes to get your cut marks.</span>`);
    return;
  }
  const m = sitesetMaths(o);
  const cuts = sitesetCuts(o, m);
  let html = `<div class="offset-headline">${Math.round(m.marks)} mm</div>
    <small class="muted">between your two marks, measured along the side you leave uncut at cut 1.</small>
    <h4>1. Cut the straight length</h4>${sitesetCutPicture(o, m)}
    <p><span class="ss-key ss-red"></span>Red: cut this &nbsp; <span class="ss-key ss-blue"></span>Blue: leave uncut, it folds here</p>
    <h4>2. Bend it</h4>${sitesetDonePicture(o, m)}
    <small class="muted">Pictures show the idea and are not to scale.</small>
    <h4>Cut 1</h4>${cuts[0]}<h4>Cut 2 (${Math.round(m.marks)} mm further on)</h4>${cuts[1]}`;
  if (o.item === "round"){
    html += `<h4>Marking points for each wedge</h4>
      <table class="ss-table"><tr><th>Round from the uncut spot, both ways</th><th>Mark each side of centre</th></tr>
      ${sitesetRoundPoints(o.dia, o.angle).map(p => `<tr><td>${Math.round(p.round)} mm</td><td>${Math.round(p.side)} mm</td></tr>`).join("")}</table>`;
    if (m.twist) html += `<p>Up and across together: one set of ${Math.round(m.R)} mm, with the uncut spot turned ${Math.round(m.twist)}° round the duct from the ${o.dir === "up" ? "bottom" : "top"}, away from the side you are moving to.</p>`;
  }
  const checks = sitesetChecks(o, m);
  if (checks) html += `<h4>Fit check</h4>${checks}`;
  const safety = o.item === "tray"
    ? "Protect cut edges, fit couplers or splice plates at each cut and keep earth continuity."
    : "NEVER alter fire-rated or smoke ductwork on site. Stiffen and seal every cut joint.";
  html += `<p><span class="badge badge-warn">Before you cut</span> ${safety} Don't drill, clamp to or hang weight from mezzanine steel without approval.</p>`;
  html += assumptionFooter(`Marks = R / sin(angle)${m.straight ? "" : " + H × tan(angle/2)"}. V = 2 × H × tan(angle/2). Metal thickness and bend allowance are ignored: mark, check against the job, then cut.`);
  setResult("ssOut", html);
}

function sitesetEsc(s){
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

/* One-page order drawing for a fabricator: overall sizes, not site cut marks. */
function sitesetOrderSheet(){
  const o = sitesetInputs();
  if (!sitesetReady(o)){ alert("Enter the duct sizes and offset first."); return; }
  const m = sitesetMaths(o);
  const rows = [
    ["Job reference", v("ssJob")],
    ["Item", o.item === "round" ? "Round duct offset (set)" : "Rectangular duct offset (set)"],
    ["Size", o.item === "round" ? `Ø${o.dia} mm` : `${o.width} wide × ${o.height} high mm`],
    ["Offset (centre to centre)", `${Math.round(m.R)} mm ${o.dir}${o.across > 0 ? `, made up of ${o.offset} ${o.dir} and ${o.across} sideways (state which side)` : ""}, looking along airflow`],
    ["Bend angle", `${o.angle}°`],
    ["Overall length, joint to joint", v("ssLength") ? v("ssLength") + " mm" : ""],
    ["Material and thickness", v("ssMaterial")], ["Flange / end type", v("ssEnds")],
    ["Pressure class", v("ssPressure")], ["Insulation or lining", v("ssLining")],
    ["Quantity", v("ssQty")], ["Notes", v("ssNotes")]
  ];
  $("printSheet")?.remove();
  const sheet = document.createElement("div");
  sheet.id = "printSheet";
  sheet.innerHTML = `<h1>Ductwork order drawing</h1>
    <table>${rows.map(([k,val]) => `<tr><th>${k}</th><td>${sitesetEsc(val || "To be confirmed")}</td></tr>`).join("")}</table>
    ${sitesetDonePicture(o, m)}
    <p><strong>Site dimensions to be confirmed before manufacture.</strong> Not to scale.</p>
    <p>Checked by: ______________________ &nbsp; Date: ____________</p>`;
  document.body.appendChild(sheet);
  window.print();
}
