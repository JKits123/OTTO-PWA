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

/* Scenario drawing: side view (up/down) or view from above (left/right), with the thing being avoided. */
function sitesetDrawing(o, m){
  const flatDir = o.dir === "left" || o.dir === "right";
  const rise = o.dir === "down" || o.dir === "right" ? -1 : 1;
  const rad = o.angle*Math.PI/180;
  const dy = 70, dx = dy/Math.tan(rad);
  const y0 = rise > 0 ? 120 : 50, y1 = y0 - rise*dy;
  const x0 = 20, x1 = 110, x2 = x1 + dx, x3 = 310;
  const obstacleY = rise > 0 ? 126 : 20;
  const obstacle = flatDir ? "column / mezz post" : rise > 0 ? "beam / mezz steel below" : "beam / mezz steel above";
  const tick = (x,y,label) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="#b91c1c" stroke-width="2"/>
    <text x="${x - 20}" y="${y + (rise > 0 ? -12 : 22)}" font-size="11" font-weight="700" fill="#b91c1c" text-anchor="middle">${label}</text>`;
  return `<svg viewBox="0 0 330 180" class="offset-diagram" role="img" aria-label="Set ${o.dir}: two cuts ${Math.round(m.marks)} mm apart">
    <rect x="${x2 + 20}" y="${obstacleY}" width="115" height="28" fill="#e2e8f0" stroke="#64748b"/>
    <text x="${x2 + 77}" y="${obstacleY + 17}" font-size="9" fill="#334155" text-anchor="middle">${obstacle}</text>
    <polyline points="${x0},${y0} ${x1},${y0} ${x2.toFixed(1)},${y1} ${x3},${y1}" fill="none" stroke="#16a34a" stroke-width="12" stroke-linejoin="round"/>
    ${tick(x1, y0, "CUT 1")}${tick(x2.toFixed(1), y1, "CUT 2")}
    <text x="165" y="174" font-size="11" fill="#0f172a" text-anchor="middle">${flatDir ? "View from above" : "Side view"} · moves ${fmtSmart(m.R)} mm ${o.dir}</text>
  </svg>`;
}

function sitesetCuts(o, m){
  const mm = x => Math.round(x) + " mm";
  const v = `<strong>V ${mm(m.vWidth)} wide</strong>, ${mm(m.vWidth/2)} each side of the mark`;
  if (o.item === "tray" && m.straight){
    const vText = `V in both side walls (${v}), point of the V at the base.`;
    const sText = "Straight cut through both side walls. Bend on the base.";
    return o.dir === "up" ? [vText, sText] : [sText, vText];
  }
  if (o.item === "tray"){
    const other = o.dir === "left" ? "right" : "left";
    return [`${o.dir} side wall and base: ${v}, down to nothing at the ${other} wall.`,
            `${other} side wall and base: the same V, down to nothing at the ${o.dir} wall.`];
  }
  const opposite = { up:["top","bottom"], down:["bottom","top"], left:["left","right"], right:["right","left"] }[o.dir];
  if (o.item === "rect"){
    return opposite.map((face, i) =>
      `Cut the ${face} face strip out and a V in both adjoining faces: ${v} at the ${face}, point at the ${opposite[1-i]}.`);
  }
  return [`Wedge out of the ${opposite[0]} of the duct, hinge line on the ${opposite[1]}.`,
          `Wedge out of the ${opposite[1]}, hinge line on the ${opposite[0]} (turned half way round from cut 1).`];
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
    <small class="muted">between the centre of cut 1 and cut 2, measured along the ${m.straight ? "base" : "outside face"} hinge line of cut 1.</small>
    <h4>Cut 1</h4>${cuts[0]}<h4>Cut 2 (${Math.round(m.marks)} mm further on)</h4>${cuts[1]}`;
  if (o.item === "round"){
    html += `<h4>Marking points for each wedge</h4>
      <table class="ss-table"><tr><th>Round from hinge line, both ways</th><th>Mark each side of centre</th></tr>
      ${sitesetRoundPoints(o.dia, o.angle).map(p => `<tr><td>${Math.round(p.round)} mm</td><td>${Math.round(p.side)} mm</td></tr>`).join("")}</table>`;
    if (m.twist) html += `<p>Up and across together: one set of ${Math.round(m.R)} mm, with the hinge line turned ${Math.round(m.twist)}° round the duct from the ${o.dir === "up" ? "bottom" : "top"}, away from the side you are moving to.</p>`;
  }
  const checks = sitesetChecks(o, m);
  if (checks) html += `<h4>Fit check</h4>${checks}`;
  html += sitesetDrawing(o, m);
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
    ${sitesetDrawing(o, m).replace(/CUT 1/g, "BEND 1").replace(/CUT 2/g, "BEND 2").replace(/two cuts [0-9]+ mm apart/, "two bends")}
    <p><strong>Site dimensions to be confirmed before manufacture.</strong> Not to scale.</p>
    <p>Checked by: ______________________ &nbsp; Date: ____________</p>`;
  document.body.appendChild(sheet);
  window.print();
}
