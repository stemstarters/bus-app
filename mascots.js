// House Points mascots. Original drawings for Dismissal Magic.
// Cute mascot heads in the Dismissal Magic bus style: chunky ink outline, flat color, dot eyes, pink cheeks.
const INK = "#2b2d42";
const hex = (h) => parseInt(h.slice(1), 16);
export const mix = (a, b, t) => { const x = hex(a), y = hex(b); const c = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t); return "#" + [16, 8, 0].map((s) => c(s).toString(16).padStart(2, "0")).join(""); };
const light = (c) => mix(c, "#ffffff", 0.6);
const dark = (c) => mix(c, "#000000", 0.32);
const S = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const s3 = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
function face(cx = 60, ey = 62, sp = 13, { mouth = true, cheeks = true, my = 0 } = {}) {
  return `<circle cx="${cx - sp}" cy="${ey}" r="5" fill="${INK}"/><circle cx="${cx + sp}" cy="${ey}" r="5" fill="${INK}"/>
  <circle cx="${cx - sp + 1.8}" cy="${ey - 1.8}" r="1.8" fill="#fff"/><circle cx="${cx + sp + 1.8}" cy="${ey - 1.8}" r="1.8" fill="#fff"/>
  ${cheeks ? `<circle cx="${cx - sp - 8}" cy="${ey + 11}" r="4.5" fill="#ff8fab" opacity=".85"/><circle cx="${cx + sp + 8}" cy="${ey + 11}" r="4.5" fill="#ff8fab" opacity=".85"/>` : ""}
  ${mouth ? `<path d="M${cx - 6} ${ey + 14 + my} Q${cx} ${ey + 20 + my} ${cx + 6} ${ey + 14 + my}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` : ""}`;
}
const bigEye = (x, y, r = 7) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="${INK}"/><circle cx="${x + r * .35}" cy="${y - r * .4}" r="${r * .38}" fill="#fff"/><circle cx="${x - r * .35}" cy="${y + r * .45}" r="${r * .18}" fill="#fff"/>`;
const nose = (cx = 60, y = 70) => `<path d="M${cx - 5} ${y} H${cx + 5} L${cx} ${y + 5} Z" fill="${INK}" ${s3}/>`;
const beak = (y = 70, c = "#F8B231") => `<path d="M52 ${y} H68 L60 ${y + 11} Z" fill="${c}" ${s3}/>`;
const shadow = `<ellipse cx="60" cy="112" rx="34" ry="4" fill="rgba(0,0,0,.12)"/>`;

export const MASCOTS = {
  phoenix: { name: "Phoenix", color: "#F2793A", draw: (c) => `
    <path d="M60 8 C66 20 74 18 72 32 C80 24 88 26 86 40 L34 40 C32 26 40 24 48 32 C46 18 54 20 60 8 Z" fill="#F8C631" ${S}/>
    <path d="M60 20 C63 27 66 28 64 36 H56 C54 28 57 27 60 20 Z" fill="#FC5A3A" ${s3}/>
    <circle cx="60" cy="68" r="38" fill="${c}" ${S}/>
    <path d="M30 88 Q60 104 90 88" fill="none" stroke="${dark(c)}" stroke-width="4" stroke-linecap="round"/>
    ${face(60, 60, 14, { mouth: false })}${beak(68)}` },
  falcon: { name: "Falcon", color: "#4C8DF0", draw: (c) => `
    <path d="M24 70 Q10 86 26 100 L38 88 Z M96 70 Q110 86 94 100 L82 88 Z" fill="${dark(c)}" ${S}/>
    <circle cx="60" cy="64" r="38" fill="${c}" ${S}/>
    <path d="M36 74 Q60 64 84 74 Q82 98 60 100 Q38 98 36 74 Z" fill="#fff" ${s3}/>
    <path d="M42 70 Q40 82 46 90 M78 70 Q80 82 74 90" fill="none" stroke="${dark(c)}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="46" cy="58" r="10" fill="#FFE08A" ${s3}/><circle cx="74" cy="58" r="10" fill="#FFE08A" ${s3}/>
    ${face(60, 58, 14, { mouth: false, cheeks: false })}
    <path d="M52 66 H68 Q70 78 60 84 Q62 76 52 66 Z" fill="#F8B231" ${s3}/>` },
  turtle: { fit: 0.8, name: "Turtle", color: "#2b9348", draw: (c) => `
    <ellipse cx="30" cy="104" rx="12" ry="7" fill="${light(c)}" ${s3}/><ellipse cx="90" cy="104" rx="12" ry="7" fill="${light(c)}" ${s3}/>
    <path d="M10 102 Q10 16 60 16 Q110 16 110 102 Z" fill="${dark(c)}" ${S}/>
    <path d="M10 102 H110" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 24 L50 40 H70 L76 24 M50 40 L40 58 M70 40 L80 58 M18 54 L40 58 L34 82 M102 54 L80 58 L86 82" fill="none" stroke="${light(c)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="60" cy="80" r="24" fill="${light(c)}" ${S}/>
    ${face(60, 78, 10)}` },
  dolphin: { name: "Dolphin", color: "#4C9BE8", draw: (c) => `<g transform="translate(60 61) scale(.8) translate(-60 -60)"><g transform="translate(4 2) scale(.94)">
    <path d="M30 46 C20 40 18 30 22 22 C28 30 34 34 40 36 Z" fill="${dark(c)}" ${S}/>
    <path d="M66 52 C74 51 82 54 86 59 C89 63 90 67 89 70 C81 68 74 64 68 58 Z" fill="${dark(c)}" ${S}/>
    <path d="M58 14 C78 12 92 24 94 38 C104 38 110 46 106 52 C102 58 94 58 88 58 C74 62 60 70 56 82 C54 92 62 98 74 96 C80 95 85 92 88 88 C92 84 98 80 106 80 C104 86 100 90 96 92 C102 96 106 102 106 108 C98 106 92 102 88 100 C78 108 56 112 42 104 C28 96 24 80 26 62 C28 32 40 14 58 14 Z" fill="${c}" ${S}/>
    <path d="M88 58 C74 62 60 70 56 82 C54 92 62 98 74 96 C80 95 85 92 88 88 C82 104 58 110 46 98 C38 88 40 72 50 64 C60 56 76 54 88 58 Z" fill="${mix(c, "#ffffff", 0.8)}"/>
    <path d="M88 58 C74 62 60 70 56 82 C54 92 62 98 74 96 C80 95 85 92 88 88" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M38 62 C30 64 23 70 19 79 C27 80 34 76 39 71 C41 68 40 64 38 62 Z" fill="${dark(c)}" ${s3}/>
    <circle cx="72" cy="36" r="5" fill="${INK}"/><circle cx="73.8" cy="34.2" r="1.8" fill="#fff"/>
    <circle cx="68" cy="47" r="4.5" fill="#ff8fab" opacity=".85"/>
    <path d="M86 51 Q94 56 102 50" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g></g>` },
  lion: { fit: 0.9, name: "Lion", color: "#F8C631", draw: (c) => `
    ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<circle cx="${(60 + Math.cos(a) * 38).toFixed(1)}" cy="${(64 + Math.sin(a) * 38).toFixed(1)}" r="14" fill="#E07B24" ${S}/>`; }).join("")}
    <circle cx="60" cy="64" r="36" fill="#E07B24"/>
    <circle cx="36" cy="38" r="9" fill="${c}" ${S}/><circle cx="84" cy="38" r="9" fill="${c}" ${S}/>
    <circle cx="60" cy="66" r="32" fill="${c}" ${S}/>
    <ellipse cx="60" cy="80" rx="14" ry="10" fill="${light(c)}"/>
    ${face(60, 62, 12)}${nose(60, 72)}` },
  tiger: { name: "Tiger", color: "#F28C28", draw: (c) => `
    <circle cx="30" cy="34" r="12" fill="${c}" ${S}/><circle cx="90" cy="34" r="12" fill="${c}" ${S}/>
    <circle cx="30" cy="34" r="5" fill="${light(c)}"/><circle cx="90" cy="34" r="5" fill="${light(c)}"/>
    <ellipse cx="60" cy="66" rx="40" ry="36" fill="${c}" ${S}/>
    <path d="M60 30 V42 M50 32 L53 42 M70 32 L67 42 M22 62 H34 M24 74 H35 M98 62 H86 M96 74 H85" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="60" cy="82" rx="18" ry="12" fill="#fff" ${s3}/>
    ${face(60, 62, 14, { my: 4 })}${nose(60, 74)}` },
  bulldog: { name: "Bulldog", color: "#C9A27C", draw: (c) => `
    <ellipse cx="60" cy="64" rx="38" ry="38" fill="${c}" ${S}/>
    <path d="M34 36 Q14 34 14 58 Q14 80 28 80 Q36 78 36 62 Q36 46 34 36 Z" fill="${dark(c)}" ${S}/>
    <path d="M86 36 Q106 34 106 58 Q106 80 92 80 Q84 78 84 62 Q84 46 86 36 Z" fill="${dark(c)}" ${S}/>
    <ellipse cx="46" cy="56" rx="9" ry="10" fill="${light(c)}"/>
    <path d="M38 82 Q38 70 60 70 Q82 70 82 82 Q82 100 60 100 Q38 100 38 82 Z" fill="${light(c)}" ${s3}/>
    <ellipse cx="60" cy="76" rx="9" ry="6" fill="${INK}"/><circle cx="57" cy="74" r="2" fill="#fff" opacity=".7"/>
    <path d="M60 82 V86 M52 86 Q56 91 60 86 Q64 91 68 86" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M57 89 Q60 97 63 89" fill="#ff8fab" ${s3}/>
    ${face(60, 58, 14, { mouth: false })}` },
  panther: { name: "Panther", color: "#6B3FA0", draw: (c) => `
    <path d="M24 46 L28 16 L50 34 Z" fill="${c}" ${S}/><path d="M96 46 L92 16 L70 34 Z" fill="${c}" ${S}/>
    <path d="M30 40 L31 24 L42 33 Z M90 40 L89 24 L78 33 Z" fill="${light(c)}"/>
    <ellipse cx="60" cy="66" rx="40" ry="36" fill="${c}" ${S}/>
    <ellipse cx="60" cy="82" rx="18" ry="12" fill="${light(c)}" ${s3}/>
    <circle cx="47" cy="62" r="8" fill="#C7F464" ${s3}/><circle cx="73" cy="62" r="8" fill="#C7F464" ${s3}/>
    ${face(60, 62, 13, { my: 4 })}${nose(60, 74)}` },
  eagle: { name: "Eagle", color: "#7A4B2A", draw: (c) => `
    <path d="M28 76 Q30 100 42 96 Q46 106 56 100 Q60 110 64 100 Q74 106 78 96 Q90 100 92 76 Z" fill="${c}" ${S}/>
    <path d="M52 26 Q56 14 64 16 Q60 20 62 26 Z" fill="#fff" ${s3}/>
    <ellipse cx="60" cy="58" rx="36" ry="34" fill="#fff" ${S}/>
    ${face(60, 56, 14, { mouth: false })}
    <path d="M47 65 Q60 61 73 66 Q77 78 66 88 Q66 80 58 78 Q49 76 47 65 Z" fill="#F8C631" ${s3}/>
    <path d="M42 46 Q47 43 52 45 M68 45 Q73 43 78 46" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` },
  bear: { name: "Bear", color: "#8B5A3C", draw: (c) => `
    <circle cx="28" cy="34" r="14" fill="${c}" ${S}/><circle cx="92" cy="34" r="14" fill="${c}" ${S}/>
    <circle cx="28" cy="34" r="6" fill="${light(c)}"/><circle cx="92" cy="34" r="6" fill="${light(c)}"/>
    <circle cx="60" cy="66" r="40" fill="${c}" ${S}/>
    <ellipse cx="60" cy="82" rx="17" ry="13" fill="${light(c)}" ${s3}/>
    ${face(60, 60, 14, { my: 6 })}<ellipse cx="60" cy="76" rx="6" ry="4.5" fill="${INK}"/>` },
  wolf: { name: "Wolf", color: "#7D8597", draw: (c) => `
    <path d="M26 50 L30 10 L52 36 Z" fill="${c}" ${S}/><path d="M94 50 L90 10 L68 36 Z" fill="${c}" ${S}/>
    <path d="M32 40 L33 22 L44 34 Z M88 40 L87 22 L76 34 Z" fill="#ffc2d1"/>
    <path d="M60 28 Q98 30 98 66 L90 76 L94 84 Q80 104 60 104 Q40 104 26 84 L30 76 L22 66 Q22 30 60 28 Z" fill="${c}" ${S}/>
    <path d="M42 82 Q60 66 78 82 Q78 102 60 102 Q42 102 42 82 Z" fill="#fff" ${s3}/>
    ${face(60, 60, 14, { my: 10 })}${nose(60, 76)}` },
  wildcat: { name: "Wildcat", color: "#D9A066", draw: (c) => `
    <path d="M26 48 L30 18 L50 36 Z" fill="${c}" ${S}/><path d="M94 48 L90 18 L70 36 Z" fill="${c}" ${S}/>
    <path d="M30 18 L28 6 M90 18 L92 6" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <path d="M60 30 Q98 30 98 66 L104 78 L94 80 Q84 104 60 104 Q36 104 26 80 L16 78 L22 66 Q22 30 60 30 Z" fill="${c}" ${S}/>
    <circle cx="40" cy="44" r="3" fill="${dark(c)}"/><circle cx="80" cy="44" r="3" fill="${dark(c)}"/><circle cx="60" cy="40" r="3" fill="${dark(c)}"/><circle cx="32" cy="76" r="3" fill="${dark(c)}"/><circle cx="88" cy="76" r="3" fill="${dark(c)}"/>
    <ellipse cx="60" cy="84" rx="16" ry="11" fill="#fff" ${s3}/>
    ${face(60, 62, 14, { my: 4 })}${nose(60, 74)}` },
  shark: { name: "Shark", color: "#5B8DB8", draw: (c) => `
    <path d="M60 8 L78 34 H42 Z" fill="${c}" ${S}/>
    <ellipse cx="60" cy="66" rx="44" ry="38" fill="${c}" ${S}/>
    <path d="M18 72 Q60 56 102 72 Q96 104 60 104 Q24 104 18 72 Z" fill="#fff" ${s3}/>
    <path d="M38 80 Q60 92 82 80" fill="#fff" ${s3}/>
    <path d="M44 82 L48 88 L52 84 L56 89 L60 85 L64 89 L68 84 L72 88 L76 82" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    ${face(60, 56, 18, { mouth: false })}` },
  owl: { name: "Owl", color: "#9C6ADE", draw: (c) => `
    <path d="M26 40 L22 14 L44 30 Z M94 40 L98 14 L76 30 Z" fill="${c}" ${S}/>
    <ellipse cx="60" cy="66" rx="40" ry="40" fill="${c}" ${S}/>
    <path d="M40 92 Q60 108 80 92 Q76 80 60 80 Q44 80 40 92 Z" fill="${light(c)}"/>
    <circle cx="44" cy="56" r="15" fill="#fff" ${s3}/><circle cx="76" cy="56" r="15" fill="#fff" ${s3}/>
    ${face(60, 56, 16, { mouth: false })}<path d="M54 68 H66 L60 78 Z" fill="#F8B231" ${s3}/>` },
  mustang: { name: "Mustang", color: "#A0522D", draw: (c) => `
    <path d="M34 34 L36 10 L50 28 Z M86 34 L84 10 L70 28 Z" fill="${c}" ${S}/>
    <path d="M60 22 Q90 24 88 60 Q88 84 80 98 Q70 108 60 108 Q50 108 40 98 Q32 84 32 60 Q30 24 60 22 Z" fill="${c}" ${S}/>
    <path d="M46 20 Q60 10 74 20 Q70 34 60 38 Q50 34 46 20 Z" fill="${INK}"/>
    <path d="M56 40 H64 L62 70 H58 Z" fill="#fff"/>
    <ellipse cx="60" cy="94" rx="20" ry="12" fill="${light(c)}" ${s3}/>
    <circle cx="53" cy="94" r="2.8" fill="${INK}"/><circle cx="67" cy="94" r="2.8" fill="${INK}"/>
    ${face(60, 60, 15, { mouth: false })}` },
  hornet: { fit: 0.9, name: "Hornet", color: "#F8C631", draw: (c) => `
    <path d="M46 32 Q40 14 30 12 M74 32 Q80 14 90 12" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="12" r="5" fill="${INK}"/><circle cx="90" cy="12" r="5" fill="${INK}"/>
    <ellipse cx="22" cy="60" rx="14" ry="20" fill="#dff3ff" ${s3} transform="rotate(-20 22 60)"/><ellipse cx="98" cy="60" rx="14" ry="20" fill="#dff3ff" ${s3} transform="rotate(20 98 60)"/>
    <circle cx="60" cy="66" r="38" fill="${c}" ${S}/>
    <path d="M26 82 Q60 92 94 82 L90 92 Q60 102 30 92 Z" fill="${INK}"/>
    <path d="M30 42 Q60 30 90 42" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    ${face(60, 60, 14)}` },
  dragon: { name: "Dragon", color: "#5CD6C0", draw: (c) => {
    const wing = mix(c, "#9246DD", 0.55), wl = mix(wing, "#ffffff", 0.5);
    const w = (k) => `<g transform="${k < 0 ? "translate(120 0) scale(-1 1)" : ""}">
      <path d="M36 54 Q26 26 4 22 Q10 34 6 44 Q14 42 14 54 Q22 50 22 62 Q28 58 34 66 Z" fill="${wing}" ${S}/>
      <path d="M34 56 L8 30 M30 58 L12 46 M30 62 L20 56" stroke="${wl}" stroke-width="2.5" stroke-linecap="round"/></g>`;
    return `<g transform="translate(60 62) scale(.84) translate(-60 -60)">${w(1)}${w(-1)}
    <path d="M38 40 Q28 24 34 8 Q42 22 50 28 Z" fill="#FFF3C4" ${S}/><path d="M82 40 Q92 24 86 8 Q78 22 70 28 Z" fill="#FFF3C4" ${S}/>
    <path d="M54 28 L60 16 L66 28 Z" fill="${wing}" ${s3}/>
    <ellipse cx="60" cy="64" rx="34" ry="34" fill="${c}" ${S}/>
    <ellipse cx="60" cy="82" rx="22" ry="14" fill="${light(c)}" ${s3}/>
    <circle cx="53" cy="80" r="2.6" fill="${INK}"/><circle cx="67" cy="80" r="2.6" fill="${INK}"/>
    ${face(60, 60, 14, { mouth: false })}
    <path d="M50 88 Q60 98 70 88" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`; } },
  ram: { fit: 0.9, name: "Ram", color: "#E8DCC4", draw: (c) => `
    <path d="M40 40 Q14 26 10 50 Q8 74 30 74 Q44 72 42 58 Q40 50 32 52 Q26 54 28 60" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
    <path d="M40 40 Q14 26 10 50 Q8 74 30 74 Q44 72 42 58 Q40 50 32 52 Q26 54 28 60" fill="none" stroke="#C9A27C" stroke-width="9" stroke-linecap="round"/>
    <path d="M80 40 Q106 26 110 50 Q112 74 90 74 Q76 72 78 58 Q80 50 88 52 Q94 54 92 60" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
    <path d="M80 40 Q106 26 110 50 Q112 74 90 74 Q76 72 78 58 Q80 50 88 52 Q94 54 92 60" fill="none" stroke="#C9A27C" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="60" cy="70" rx="27" ry="34" fill="${c}" ${S}/>
    ${[42, 51, 60, 69, 78].map((x) => `<circle cx="${x}" cy="38" r="9" fill="#fff" ${s3}/>`).join("")}
    ${[42, 51, 60, 69, 78].map((x) => `<circle cx="${x}" cy="40" r="8" fill="#fff"/>`).join("")}
    ${face(60, 66, 11, { my: 8 })}<ellipse cx="60" cy="84" rx="4" ry="3" fill="${INK}"/>` },
  gator: { fit: 0.92, name: "Gator", color: "#4F9D2D", draw: (c) => `
    <circle cx="42" cy="40" r="15" fill="${c}" ${S}/><circle cx="78" cy="40" r="15" fill="${c}" ${S}/>
    <path d="M22 54 Q22 40 60 40 Q98 40 98 54 V84 Q98 104 60 104 Q22 104 22 84 Z" fill="${c}" ${S}/>
    <path d="M28 78 H92" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M34 78 L38 86 L42 78 M50 78 L54 86 L58 78 M62 78 L66 86 L70 78 M78 78 L82 86 L86 78" fill="#fff" ${s3}/>
    <circle cx="52" cy="62" r="2.6" fill="${INK}"/><circle cx="68" cy="62" r="2.6" fill="${INK}"/>
    ${face(60, 40, 18, { mouth: false, cheeks: false })}<circle cx="30" cy="66" r="4.5" fill="#ff8fab" opacity=".85"/><circle cx="90" cy="66" r="4.5" fill="#ff8fab" opacity=".85"/>` },
  cardinal: { fit: 0.9, name: "Cardinal", color: "#D7263D", draw: (c) => `
    <path d="M60 30 L50 6 L66 18 L74 4 L74 30 Z" fill="${c}" ${S}/>
    <circle cx="60" cy="66" r="38" fill="${c}" ${S}/>
    <path d="M34 56 Q60 50 86 56 Q84 84 60 88 Q36 84 34 56 Z" fill="${INK}"/>
    <circle cx="47" cy="60" r="5" fill="#fff"/><circle cx="73" cy="60" r="5" fill="#fff"/>
    <circle cx="47" cy="60" r="3" fill="${INK}"/><circle cx="73" cy="60" r="3" fill="${INK}"/>
    <circle cx="35" cy="76" r="4.5" fill="#ff8fab" opacity=".9"/><circle cx="85" cy="76" r="4.5" fill="#ff8fab" opacity=".9"/>
    <path d="M50 66 H70 L60 80 Z" fill="#F8963A" ${s3}/>` },
};

export const MASCOT_IDS = Object.keys(MASCOTS);

export function mascotSVG(id, color, size = 96) {
  const m = MASCOTS[id] || MASCOTS.bear;
  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">${shadow}${m.fit ? `<g transform="translate(60 60) scale(${m.fit}) translate(-60 -60)">${m.draw(color || m.color)}</g>` : m.draw(color || m.color)}</svg>`;
}
