/* =====================================================================
   House Points — part of Dismissal Magic
     /CODE/points            → pick your house, then your group
     /CODE/points/<group>    → kid page: tap your name, type your points
     /CODE/points/admin      → goes to the House Points tab of the School Dashboard
     /CODE/points/print/<g>  → printable "still missing points" list
   Five houses. One entry per kid per week, up to the week's max.
   ===================================================================== */

import { MASCOTS, MASCOT_IDS, mascotSVG, mix } from "./mascots.js";

// Up to 8 houses. Each school can rename them, pick colors, and choose a
// mascot drawing or upload its own picture (saved in hp_config.houses).
export const HOUSE_IDS = ["phoenixes", "falcons", "turtles", "dolphins", "lions", "house6", "house7", "house8"];
export const HOUSE_COLORS = ["#F2793A", "#D7263D", "#FC52B3", "#9246DD", "#6B3FA0", "#4C8DF0", "#1d4e89", "#2FC2A3",
  "#2b9348", "#4F9D2D", "#F8C631", "#C9A27C", "#8B5A3C", "#7d8597", "#2b2d42"];
const DEFAULT_HOUSES = [
  { id: "phoenixes", name: "Phoenixes", color: "#F2793A", mascot: "phoenix" },
  { id: "falcons", name: "Falcons", color: "#4C8DF0", mascot: "falcon" },
  { id: "turtles", name: "Turtles", color: "#2b9348", mascot: "turtle" },
  { id: "dolphins", name: "Dolphins", color: "#2FC2A3", mascot: "dolphin" },
  { id: "lions", name: "Lions", color: "#F8C631", mascot: "lion" },
];
const okColor = (c) => /^#[0-9a-f]{6}$/i.test(c || "");
const okImg = (v) => typeof v === "string" && v.length < 60000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
function finishHouse(x) {
  const d = DEFAULT_HOUSES.find((y) => y.id === x.id) || {};
  const color = okColor(x.color) ? x.color.toUpperCase() : d.color || "#9246DD";
  return { id: x.id, name: String(x.name || d.name || "House").trim().slice(0, 24) || "House", color,
    mascot: MASCOTS[x.mascot] ? x.mascot : d.mascot || "bear", img: okImg(x.img) ? x.img : "",
    tint: mix(color, "#ffffff", 0.85), dark: mix(color, "#000000", 0.4) };
}
export const HOUSES = [];
export function setHouses(list) {
  const seen = new Set();
  const src = (Array.isArray(list) ? list : []).filter((x) => x && HOUSE_IDS.includes(x.id) && !seen.has(x.id) && seen.add(x.id));
  HOUSES.splice(0, HOUSES.length, ...(src.length ? src : DEFAULT_HOUSES).slice(0, 8).map(finishHouse));
}
setHouses(null);
// Fetch this school's houses (names, colors, mascots) before drawing.
export async function loadHouses(api, code) {
  const r = api.hpHouseSetup ? await api.hpHouseSetup(code).catch(() => null) : null;
  if (r?.ok) setHouses(r.houses);
  return HOUSES;
}
const houseOf = (id) => HOUSES.find((h) => h.id === id) || HOUSES[0];
const TILT = [-6, 5, -4, 6, -3];

const HP_ERRORS = {
  group_not_found: "We couldn't find that group. Ask a group leader for the group's link.",
  student_not_found: "We couldn't find that name. Ask your teacher.",
  points_off: "House Points is turned off for this school.",
  points_invalid: "Type a number.",
  already_entered: "You already entered your points this week.",
  group_invalid: "Give the group a name and pick a house.",
  group_limit: "That's the most groups a school can have.",
  houses_invalid: "Those houses couldn't be saved. A picture may be too big.",
  max_invalid: "The max must be between 1 and 999.",
  reset_invalid: "That didn't work. Try again.",
};

/* ------------------------------ week helpers --------------------------- */
function mondayOf(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseDay = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
function weekLabel(ws) {
  const a = parseDay(ws), b = new Date(a); b.setDate(a.getDate() + 4);
  const mo = (d) => d.toLocaleDateString([], { month: "short" });
  return a.getMonth() === b.getMonth() ? `${mo(a)} ${a.getDate()}–${b.getDate()}` : `${mo(a)} ${a.getDate()} – ${mo(b)} ${b.getDate()}`;
}
function shiftWeek(ws, n) { const d = parseDay(ws); d.setDate(d.getDate() + 7 * n); return isoDay(d); }

/* --------------------------- APIs (demo + live) ------------------------ */
// The live version: thin wrappers around the hp_ database functions (supabase/08-house-points.sql).
export function livePointsApi(rpc) {
  return {
    hpHouses: (code) => rpc("hp_get_houses", { p_code: code }),
    hpGroup: (code, group) => rpc("hp_get_group", { p_code: code, p_group: group }),
    hpSubmit: (code, group, student, points) => rpc("hp_submit", { p_code: code, p_group: group, p_student: student, p_points: points }),
    hpTotals: (code) => rpc("hp_totals", { p_code: code }),
    hpAdminGet: (code, pin, week) => rpc("hp_admin_get", { p_code: code, p_pin: pin, p_week: week || null }),
    hpSaveGroup: (code, pin, group) => rpc("hp_admin_save_group", { p_code: code, p_pin: pin, p_group: group }),
    hpDeleteGroup: (code, pin, group) => rpc("hp_admin_delete_group", { p_code: code, p_pin: pin, p_group: group }),
    hpSetMax: (code, pin, max, scope) => rpc("hp_admin_set_max", { p_code: code, p_pin: pin, p_max: max, p_scope: scope }),
    hpReopen: (code, pin, student) => rpc("hp_admin_reopen", { p_code: code, p_pin: pin, p_student: student }),
    hpSetEnabled: (code, pin, on) => rpc("hp_admin_set_enabled", { p_code: code, p_pin: pin, p_enabled: on }),
    hpReset: (code, pin, what) => rpc("hp_admin_reset", { p_code: code, p_pin: pin, p_what: what }),
    hpHouseSetup: (code) => rpc("hp_get_house_setup", { p_code: code }),
    hpSaveHouses: (code, pin, houses) => rpc("hp_admin_save_houses", { p_code: code, p_pin: pin, p_houses: houses }),
  };
}

// Demo mode: the same answers, kept in this browser only.
export function demoPointsApi(store, checkPin) {
  const key = (c) => "hpdemo:" + c;
  const load = (c) => store.get(key(c)) || null;
  const save = (c, v) => store.set(key(c), v);
  const rid = () => "x" + Math.random().toString(36).slice(2, 10);
  const week = () => isoDay(mondayOf(new Date()));
  const maxOf = (db, w) => (db.weekMax || {})[w] || db.config.max_default;
  const pinOk = async (code, pin) => {
    const r = await checkPin(code, pin);
    if (r?.ok && !load(code)) save(code, { config: { enabled: true, max_default: 20 }, weekMax: {}, groups: [], entries: {} });
    return r;
  };
  const active = (g) => g.students.filter((s) => s.active !== false);
  return {
    async hpHouseSetup(code) {
      return { ok: true, houses: load(code)?.config.houses || null };
    },
    async hpSaveHouses(code, pin, houses) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      if (!Array.isArray(houses) || !houses.length || houses.length > 8) return { ok: false, error: "houses_invalid" };
      const db = load(code); db.config.houses = houses; save(code, db);
      return { ok: true };
    },
    async hpHouses(code) {
      const db = load(code);
      if (!db) return { ok: true, enabled: false, groups: [] };
      const w = week();
      return { ok: true, enabled: db.config.enabled, week_start: w, max: maxOf(db, w),
        groups: db.groups.map((g) => ({ id: g.id, house: g.house, name: g.name, kids: active(g).length,
          done: active(g).filter((s) => db.entries[s.id]?.[w] != null).length })) };
    },
    async hpGroup(code, id) {
      const db = load(code), g = db?.groups.find((x) => x.id === id);
      if (!g) return { ok: false, error: "group_not_found" };
      if (!db.config.enabled) return { ok: false, error: "points_off" };
      const w = week();
      return { ok: true, week_start: w, max: maxOf(db, w), group: { id: g.id, house: g.house, name: g.name },
        students: active(g).map((s) => ({ id: s.id, name: s.name, points: db.entries[s.id]?.[w] ?? null })) };
    },
    async hpSubmit(code, gid, sid, pts) {
      const db = load(code), g = db?.groups.find((x) => x.id === gid), s = g && active(g).find((x) => x.id === sid);
      if (!s || !db.config.enabled) return { ok: false, error: "student_not_found" };
      const w = week(), max = maxOf(db, w);
      if (!Number.isInteger(pts) || pts < 0) return { ok: false, error: "points_invalid" };
      if (pts > max) return { ok: false, error: "too_many", max };
      if (db.entries[sid]?.[w] != null) return { ok: false, error: "already_entered" };
      (db.entries[sid] = db.entries[sid] || {})[w] = pts;
      save(code, db);
      return { ok: true, points: pts };
    },
    async hpTotals(code) {
      const db = load(code);
      if (!db?.config.enabled) return { ok: true, enabled: false };
      const w = week(), totals = {};
      HOUSES.forEach((h) => (totals[h.id] = 0));
      db.groups.forEach((g) => g.students.forEach((s) => (totals[g.house] += db.entries[s.id]?.[w] || 0)));
      return { ok: true, enabled: true, week_start: w, totals };
    },
    async hpAdminGet(code, pin, wk) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      const db = load(code), w = wk ? isoDay(mondayOf(parseDay(wk))) : week();
      return { ok: true, enabled: db.config.enabled, max_default: db.config.max_default, week_start: w, this_week: week(),
        max: maxOf(db, w), week_max_set: !!(db.weekMax || {})[w],
        groups: db.groups.map((g) => ({ id: g.id, house: g.house, name: g.name, sort: g.sort || 0,
          students: active(g).map((s) => ({ id: s.id, name: s.name, points: db.entries[s.id]?.[w] ?? null })) })) };
    },
    async hpSaveGroup(code, pin, grp) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      const db = load(code), name = String(grp.name || "").trim().slice(0, 40);
      if (!name || !HOUSES.some((h) => h.id === grp.house)) return { ok: false, error: "group_invalid" };
      let g = grp.id && db.groups.find((x) => x.id === grp.id);
      if (!g) { g = { id: rid(), students: [] }; db.groups.push(g); }
      Object.assign(g, { house: grp.house, name, sort: grp.sort || 0 });
      const keep = [];
      (grp.students || []).forEach((st, i) => {
        const nm = String(st.name || "").trim().replace(/\s+/g, " ").slice(0, 40);
        if (!nm) return;
        let s = st.id && g.students.find((x) => x.id === st.id);
        if (!s) { s = { id: rid() }; g.students.push(s); }
        Object.assign(s, { name: nm, sort: i, active: true });
        keep.push(s.id);
      });
      g.students.forEach((s) => { if (!keep.includes(s.id)) s.active = false; });
      g.students.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
      save(code, db);
      return { ok: true, id: g.id };
    },
    async hpDeleteGroup(code, pin, id) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      const db = load(code); db.groups = db.groups.filter((g) => g.id !== id); save(code, db);
      return { ok: true };
    },
    async hpSetMax(code, pin, max, scope) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      if (!Number.isInteger(max) || max < 1 || max > 999) return { ok: false, error: "max_invalid" };
      const db = load(code), w = week();
      db.weekMax = db.weekMax || {};
      if (scope === "week") db.weekMax[w] = max; else { db.config.max_default = max; delete db.weekMax[w]; }
      save(code, db);
      return { ok: true, max: maxOf(db, w) };
    },
    async hpReopen(code, pin, sid) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      const db = load(code); if (db.entries[sid]) delete db.entries[sid][week()]; save(code, db);
      return { ok: true };
    },
    async hpSetEnabled(code, pin, on) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      const db = load(code); db.config.enabled = !!on; save(code, db);
      return { ok: true };
    },
    async hpReset(code, pin, what) {
      const r = await pinOk(code, pin);
      if (!r?.ok) return r;
      const db = load(code);
      if (what === "everything") { db.groups = []; db.weekMax = {}; db.entries = {}; }
      else if (what === "points") { db.entries = {}; db.groups.forEach((g) => (g.students = active(g))); }
      else return { ok: false, error: "reset_invalid" };
      save(code, db);
      return { ok: true };
    },
  };
}

/* ------------------------------- drawing -------------------------------- */
// The house's mascot in its colored circle: an uploaded picture or one of the drawings.
export function mascotArt(h) {
  return h.img ? `<img src="${h.img}" alt="" />` : mascotSVG(h.mascot, h.color, 120);
}
export function mascot(h, size = 64) {
  return `<span class="hp-mascot${h.img ? " pic" : ""}" style="--hc:${h.color};--ht:${h.tint};width:${size}px;height:${size}px" aria-hidden="true">${mascotArt(h)}</span>`;
}
// Read an uploaded picture, crop it to a square and shrink it so it can be saved with the school.
function circlePicture(file, bg) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const n = 240, c = document.createElement("canvas"); c.width = c.height = n;
      const g = c.getContext("2d"), side = Math.min(im.width, im.height);
      g.fillStyle = bg || "#ffffff"; g.fillRect(0, 0, n, n);
      g.drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, n, n);
      URL.revokeObjectURL(url);
      let out = c.toDataURL("image/jpeg", 0.85);
      if (out.length > 55000) out = c.toDataURL("image/jpeg", 0.6);
      resolve(out);
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    im.src = url;
  });
}
const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/* ================================ ROUTER ================================ */
export function renderPoints(ctx, r) {
  const view = (r.pview || "").toLowerCase();
  // Group leaders now use the House Points tab of the School Dashboard.
  if (view === "admin") { ctx.sess.set("dmtab:" + r.code, "points"); return ctx.go(`/${r.code}/admin`, true); }
  if (view === "print") return leaderGate(ctx, r.code, () => printView(ctx, r.code, r.pid, r.week));
  if (view) return kidPage(ctx, r.code, r.pview);
  return pickGroup(ctx, r.code);
}

/* -------------------------- pick house → group -------------------------- */
async function pickGroup(ctx, code) {
  const { $app, esc, headBlock, applyTheme, THEMES, api, store, demoBanner, go } = ctx;
  applyTheme(THEMES.STEMstarters);
  document.title = "House Points";
  $app.innerHTML = `<div class="loading">⭐ Loading…</div>`;
  const [r, school] = await Promise.all([api.hpHouses(code), api.getSchool(code).catch(() => null), loadHouses(api, code)]);
  if (school?.settings?.theme) applyTheme(school.settings.theme);
  const name = school?.settings?.name || "";
  if (!r?.ok || !school) { $app.innerHTML = `<div class="center-card card"><h2>${esc(ctx.ERRORS[r?.error] || ctx.ERRORS.not_found)}</h2><a href="/">Home</a></div>`; return; }
  const last = store.get("hpgroup:" + code);
  const lastGroup = last && r.groups.find((g) => g.id === last);
  let house = null;

  function draw() {
    const groups = r.groups.filter((g) => g.house === house);
    const h = house && houseOf(house);
    $app.innerHTML = `${demoBanner()}
      <div class="page hp">
        ${headBlock({ compact: true, pill: `House Points${name ? " · " + esc(name) : ""}`, title: house ? `${esc(h.name)}: pick your group` : "Pick your house",
          right: house ? `<button class="btn small light" id="hp-back">← Houses</button>` : `<a class="btn small light" href="/${esc(code)}/admin">Group leaders</a>` })}
        ${!r.enabled ? `<div class="message">${r.groups.length ? HP_ERRORS.points_off : "House Points isn't set up yet. A group leader can set it up with the school PIN."}</div>` : ""}
        ${!house && lastGroup ? `<a class="hp-again card" href="/${esc(code)}/points/${esc(lastGroup.id)}">${mascot(houseOf(lastGroup.house), 52)}<span><b>Open ${esc(houseOf(lastGroup.house).name)} · ${esc(lastGroup.name)} again</b><span class="muted small">Last used on this computer</span></span></a>` : ""}
        ${!house ? `<div class="hp-houses">${HOUSES.map((x, i) => {
            const n = r.groups.filter((g) => g.house === x.id).length;
            return `<button class="hp-house card" data-house="${x.id}" style="--hc:${x.color}">${mascot(x, 104, i)}<span class="hp-house-name">${esc(x.name)}</span><span class="muted small">${n} group${n === 1 ? "" : "s"}</span></button>`;
          }).join("")}</div>`
        : groups.length ? `<div class="hp-groups">${groups.map((g) => `
            <a class="hp-group card" style="--hc:${h.color}" href="/${esc(code)}/points/${esc(g.id)}">
              <span class="hp-group-name">${esc(g.name)}</span>
              <span class="muted small">${g.kids} kid${g.kids === 1 ? "" : "s"} · ${g.done} entered</span>
            </a>`).join("")}</div>`
        : `<div class="message">No ${esc(h.name)} groups yet. A group leader can add them.</div>`}
      </div>`;
    $app.querySelectorAll("[data-house]").forEach((b) => (b.onclick = () => { house = b.dataset.house; draw(); }));
    const back = document.getElementById("hp-back");
    if (back) back.onclick = () => { house = null; draw(); };
  }
  draw();
}

/* -------------------------------- kid page ------------------------------ */
async function kidPage(ctx, code, groupId) {
  const { $app, esc, headBlock, applyTheme, THEMES, api, store, demoBanner, openModal, closeModal } = ctx;
  applyTheme(THEMES.STEMstarters);
  document.title = "House Points";
  let data = null, timer = null;
  ctx.setCleanup(() => clearInterval(timer));

  async function load() {
    const [r] = await Promise.all([api.hpGroup(code, groupId), loadHouses(api, code)]);
    if (!r?.ok) {
      clearInterval(timer);
      $app.innerHTML = `<div class="center-card card"><h2>${esc(HP_ERRORS[r?.error] || ctx.ERRORS.network)}</h2><a href="/${esc(code)}/points">Pick a group</a></div>`;
      return;
    }
    data = r;
    store.set("hpgroup:" + code, groupId);
    draw();
  }

  function draw() {
    if (document.querySelector(".hp-pad")) return; // don't redraw under an open number pad
    const h = houseOf(data.group.house);
    const kids = data.students;
    const done = kids.filter((s) => s.points != null).length;
    document.title = `${h.name} · ${data.group.name} — House Points`;
    $app.innerHTML = `${demoBanner()}
      <div class="page hp hp-kids">
        ${headBlock({ compact: true, pill: `House Points · Week of ${esc(weekLabel(data.week_start))} · Up to ${data.max} points`,
          title: `<span class="hp-title">${mascot(h, 64)}<span>${esc(h.name)} · ${esc(data.group.name)}</span></span>`, sub: "Tap your name to add your points. One entry per week.",
          right: `<div class="hp-count"><b>${done} / ${kids.length}</b><span>entered this week</span></div>` })}
        ${kids.length ? `<div class="hp-tiles">${kids.map((s, i) => {
            const has = s.points != null;
            return `<button class="hp-tile card ${has ? "done" : "todo"}" data-kid="${esc(s.id)}" aria-label="${esc(s.name)}${has ? ", already entered" : ", add points"}">
              <span class="hp-initials" style="transform:rotate(${TILT[i % 5]}deg)">${esc(initials(s.name))}</span>
              <span class="hp-name">${esc(s.name)}</span>
              <span class="hp-tag ${has ? "done" : "todo"}">${has ? `${s.points} pts` : "Needs points"}</span>
            </button>`;
          }).join("")}</div>
          <p class="hp-hint">Dashed cards still need points this week.</p>`
        : `<div class="message">No names in this group yet. A group leader can add them.</div>`}
        <p class="hp-foot"><a href="/${esc(code)}/points" class="muted small">Change group</a></p>
      </div>`;
    $app.querySelectorAll("[data-kid]").forEach((b) => (b.onclick = () => openKid(kids.find((s) => s.id === b.dataset.kid))));
  }

  function openKid(s) {
    if (!s) return;
    if (s.points != null) {
      openModal(`<div class="hp-locked">
        <h2>${esc(s.name)}</h2>
        <div class="hp-locked-box"><b>${s.points} pts</b><span>You already entered your points this week.</span></div>
        <p class="muted">Made a mistake? Ask your teacher. They can open it again.</p>
        <button class="btn primary big" data-close>OK</button></div>`);
      return;
    }
    let entry = "";
    openModal(`<div class="hp-pad">
      <div class="row spread nowrap"><h2>${esc(s.name)}</h2><button class="icon-btn" data-close aria-label="Close">✕</button></div>
      <p class="muted">How many house points did you earn this week? The most is ${data.max}.</p>
      <div class="hp-display" id="hp-display" aria-live="polite">0</div>
      <p class="err" id="hp-err"></p>
      <div class="hp-keys">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "Clear", "0", "⌫"].map((k) =>
        `<button class="hp-key${k.length > 1 ? " fn" : ""}" data-k="${k}" aria-label="${k === "⌫" ? "Back" : k}">${k}</button>`).join("")}</div>
      <button class="btn primary huge hp-save" id="hp-save">Save my points</button>
    </div>`);
    const disp = document.getElementById("hp-display"), err = document.getElementById("hp-err");
    const show = () => { disp.textContent = entry || "0"; };
    document.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => {
      const k = b.dataset.k;
      err.textContent = "";
      if (k === "Clear") entry = "";
      else if (k === "⌫") entry = entry.slice(0, -1);
      else {
        const t = (entry === "0" ? "" : entry) + k;
        if (parseInt(t, 10) > data.max) { err.textContent = `That's more than ${data.max}. Try again.`; return; }
        entry = t;
      }
      show();
    }));
    document.getElementById("hp-save").onclick = async (e) => {
      if (entry === "") { err.textContent = "Type your points first."; return; }
      e.target.disabled = true;
      const r = await api.hpSubmit(code, groupId, s.id, parseInt(entry, 10));
      e.target.disabled = false;
      if (!r?.ok) {
        err.textContent = r?.error === "too_many" ? `That's more than ${r.max}. Try again.` : (HP_ERRORS[r?.error] || ctx.ERRORS.network);
        if (r?.error === "already_entered" || r?.error === "too_many") { data.max = r.max || data.max; }
        return;
      }
      closeModal();
      ctx.toast(`Saved! ${s.name}: ${r.points} points`);
      load();
    };
  }

  $app.innerHTML = `<div class="loading">⭐ Loading…</div>`;
  await load();
  timer = setInterval(() => { if (!document.hidden) load(); }, 30000);
}

/* ------------------------------ leader sign-in --------------------------- */
function leaderGate(ctx, code, then) {
  const { $app, esc, applyTheme, THEMES, api, store, sess, demoBanner } = ctx;
  const pinKey = "buspin:" + code;
  if (sess.get(pinKey) || store.get(pinKey)) return then();
  applyTheme(THEMES.STEMstarters);
  document.title = "House Points — group leaders";
  $app.innerHTML = `${demoBanner()}
    <div class="center-card card">
      <div class="hp-gate-icons">${HOUSES.map((h, i) => mascot(h, 48, i)).join("")}</div>
      <h1>House Points</h1>
      <p class="muted">Group leaders · school code <b>${esc(code)}</b></p>
      <form id="pin-form" class="stack">
        <label class="sr" for="pin">School PIN</label>
        <input id="pin" class="code-input" type="password" inputmode="numeric" placeholder="PIN" autocomplete="current-password" autofocus />
        <label class="check"><input type="checkbox" id="remember" /> Keep me signed in on this device</label>
        <button class="btn primary big" type="submit">Sign in</button>
        <p class="err" id="pin-err"></p>
      </form>
      <p class="muted small">It's the same PIN as the School Dashboard.</p>
      <p><a href="/${esc(code)}/points" class="muted">← Kid pages</a></p>
    </div>`;
  document.getElementById("pin-form").onsubmit = async (e) => {
    e.preventDefault();
    const p = document.getElementById("pin").value.trim();
    const r = await api.checkPin(code, p);
    if (!r?.ok) { document.getElementById("pin-err").textContent = ctx.ERRORS[r?.error] || ctx.ERRORS.network; return; }
    sess.set(pinKey, p);
    if (document.getElementById("remember").checked) store.set(pinKey, p);
    then();
  };
}
const pinOf = (ctx, code) => ctx.sess.get("buspin:" + code) || ctx.store.get("buspin:" + code);

/* -------------- House Points tab inside the School Dashboard ------------- */
// Mounted by app.js's adminPanel into the "House Points" tab. The Dashboard
// already checked the school PIN, so there is no second sign-in here.
export function mountHousePoints(ctx, code, pin, host, { onBadPin, isVisible }) {
  const { esc, api, openModal, closeModal, confirmModal, toast } = ctx;
  let d = null, week = null, maxDraft = null, stopped = false;
  const fail = (r) => toast(HP_ERRORS[r?.error] || ctx.ERRORS[r?.error] || ctx.ERRORS.network);

  async function load() {
    if (stopped) return;
    const [r] = await Promise.all([api.hpAdminGet(code, pin, week), loadHouses(api, code)]);
    if (stopped) return;
    if (!r?.ok) {
      if (r?.error === "bad_pin" || r?.error === "locked") return onBadPin();
      host.innerHTML = `<div class="card"><p>${esc(HP_ERRORS[r?.error] || ctx.ERRORS[r?.error] || ctx.ERRORS.network)}</p><button class="btn small" id="hp-retry">Try again</button></div>`;
      host.querySelector("#hp-retry").onclick = load;
      return;
    }
    d = r;
    if (maxDraft == null) maxDraft = d.max;
    draw();
  }

  function draw() {
    if (document.querySelector(".modal-back")) return; // don't redraw under an open window
    const isThis = d.week_start === d.this_week;
    const all = d.groups.flatMap((g) => g.students);
    const doneAll = all.filter((s) => s.points != null).length;
    host.innerHTML = `
      ${!d.enabled ? `<div class="message hp-offmsg">House Points is turned off, so kid pages are closed. <button class="btn small" id="hp-on">Turn it on</button></div>` : ""}
      <div class="hp-bar">
        <section class="card hp-maxbar">
          <label for="mx"><b>Most points per kid</b></label>
          <div class="row nowrap hp-stepper">
            <button class="icon-btn" id="mx-down" aria-label="Lower the max">−</button>
            <input id="mx" type="number" inputmode="numeric" min="1" max="999" value="${maxDraft}" />
            <button class="icon-btn" id="mx-up" aria-label="Raise the max">+</button>
          </div>
          <select id="mx-scope" aria-label="How long this max lasts">
            <option value="week"${d.week_max_set ? " selected" : ""}>this week only</option>
            <option value="always"${d.week_max_set ? "" : " selected"}>every week</option>
          </select>
          <button class="btn small primary" id="mx-save">Save</button>
        </section>
        <section class="card hp-weekbar">
          <button class="icon-btn" id="wk-prev" aria-label="Previous week">‹</button>
          <div class="hp-weeklabel"><b>Week of ${esc(weekLabel(d.week_start))}</b><span class="muted small">${isThis ? "This week" : "Past week"} · ${doneAll} of ${all.length} kids entered</span></div>
          <button class="icon-btn" id="wk-next" aria-label="Next week" ${isThis ? "disabled" : ""}>›</button>
        </section>
        <button class="btn hp-kidbtn" id="hp-houses">Houses &amp; mascots</button>
        <a class="btn hp-kidbtn" href="/${esc(code)}/points" target="_blank" rel="noopener">Kid pages ↗</a>
      </div>
      <div class="hp-cols">
        ${HOUSES.map((h, hi) => {
          const groups = d.groups.filter((g) => g.house === h.id);
          const pts = groups.reduce((a, g) => a + g.students.reduce((b, s) => b + (s.points || 0), 0), 0);
          return `<section class="card hp-col" style="--hc:${h.color};--ht:${h.tint}">
            <div class="hp-col-head"><button class="hp-col-edit" data-house-edit="${h.id}" title="Change name, color or mascot">${mascot(h, 46)}</button><h3>${esc(h.name)}</h3></div>
            <div class="hp-col-pts">${pts} pts ${isThis ? "this week" : "that week"}</div>
            ${groups.map((g) => {
              const miss = g.students.filter((s) => s.points == null).length;
              return `<div class="hp-g">
                <div class="hp-g-top">
                  <button class="linklike hp-gname" data-entries="${esc(g.id)}" title="See who entered">${esc(g.name)}</button>
                  <button class="hp-tag ${miss || !g.students.length ? "todo" : "done"}" data-entries="${esc(g.id)}" title="See who entered">${g.students.length - miss} of ${g.students.length}</button>
                </div>
                <div class="hp-g-btns">
                  <a class="btn tiny" href="/${esc(code)}/points/${esc(g.id)}" target="_blank" rel="noopener">Open</a>
                  <a class="btn tiny" href="/${esc(code)}/points/print/${esc(g.id)}${isThis ? "" : "?w=" + d.week_start}" target="_blank" rel="noopener">Print</a>
                  <button class="btn tiny" data-edit="${esc(g.id)}">Edit</button>
                </div>
              </div>`;
            }).join("")}
            <button class="hp-addg" data-add="${h.id}">+ Add a group</button>
          </section>`;
        }).join("")}
      </div>
      <details class="card hp-danger">
        <summary>End of the year, or turning House Points off</summary>
        <p class="muted">Clear points when a new year starts. Removing everything also deletes every group and name.</p>
        <div class="row">
          ${d.enabled ? `<button class="btn" id="hp-off">Turn House Points off</button>` : ""}
          <button class="btn danger" id="rs-points">Clear all points</button>
          <button class="btn danger" id="rs-all">Remove all groups and names</button>
        </div>
      </details>`;
    wire(isThis);
  }

  function wire(isThis) {
    const $ = (id) => host.querySelector("#" + id);
    const mx = $("mx");
    mx.oninput = () => { maxDraft = parseInt(mx.value, 10) || ""; };
    $("mx-down").onclick = () => { maxDraft = Math.max(1, (parseInt(mx.value, 10) || 1) - 1); mx.value = maxDraft; };
    $("mx-up").onclick = () => { maxDraft = Math.min(999, (parseInt(mx.value, 10) || 0) + 1); mx.value = maxDraft; };
    $("mx-save").onclick = async () => {
      const r = await api.hpSetMax(code, pin, parseInt(mx.value, 10), $("mx-scope").value);
      if (!r?.ok) return fail(r);
      maxDraft = r.max; toast(`Saved. Kids can enter up to ${r.max} points.`); load();
    };
    $("wk-prev").onclick = () => { week = shiftWeek(d.week_start, -1); load(); };
    $("wk-next").onclick = () => { const n = shiftWeek(d.week_start, 1); week = n >= d.this_week ? null : n; load(); };
    if ($("hp-on")) $("hp-on").onclick = async () => { const r = await api.hpSetEnabled(code, pin, true); r?.ok ? load() : fail(r); };
    if ($("hp-off")) $("hp-off").onclick = () => confirmModal("Turn House Points off? Kid pages close until you turn it back on. Nothing is deleted.", "Turn off", async () => { const r = await api.hpSetEnabled(code, pin, false); r?.ok ? load() : fail(r); });
    $("rs-points").onclick = () => confirmModal("Clear every week's points for the whole school? Groups and names stay.", "Clear all points", async () => { const r = await api.hpReset(code, pin, "points"); r?.ok ? (toast("All points cleared."), load()) : fail(r); });
    $("rs-all").onclick = () => confirmModal("Remove every group, every name and all points? This can't be undone.", "Remove everything", async () => { const r = await api.hpReset(code, pin, "everything"); r?.ok ? (toast("Everything removed."), load()) : fail(r); });
    host.querySelectorAll("[data-entries]").forEach((b) => (b.onclick = () => showEntries(d.groups.find((g) => g.id === b.dataset.entries), isThis)));
    $("hp-houses").onclick = () => editHouses();
    host.querySelectorAll("[data-house-edit]").forEach((b) => (b.onclick = () => editHouses(b.dataset.houseEdit)));
    host.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => editGroup({ house: b.dataset.add, name: "", students: [] })));
    host.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => editGroup(d.groups.find((g) => g.id === b.dataset.edit))));
  }

  // Houses: name, color, mascot drawing or uploaded picture. Up to 8.
  function editHouses(startId) {
    let draft = HOUSES.map(({ id, name, color, mascot: m, img }) => ({ id, name, color, mascot: m, img }));
    let sel = draft.find((x) => x.id === startId) ? startId : draft[0].id;
    const cur = () => draft.find((x) => x.id === sel);
    const look = (x) => finishHouse(x);
    const groupsIn = (id) => d.groups.filter((g) => g.house === id).length;

    function paint() {
      const x = cur(), hx = look(x);
      const root = document.getElementById("hm-root");
      if (!root) return;
      const box = root.closest(".modal"), top = box ? box.scrollTop : 0;
      root.innerHTML = `
        <h2>Houses and mascots</h2>
        <div class="hp-hm">
          <div class="hp-hm-list">
            ${draft.map((y) => { const hy = look(y); return `<button class="hp-hm-item${y.id === sel ? " on" : ""}" data-sel="${y.id}" style="--hc:${hy.color}">${mascot(hy, 40)}<span>${esc(hy.name)}</span></button>`; }).join("")}
            ${draft.length < 8 ? `<button class="hp-addg" id="hm-add">+ Add a house</button>` : `<p class="muted small">8 houses is the most.</p>`}
          </div>
          <div class="hp-hm-edit" style="--hc:${hx.color}">
            <div class="hp-hm-top">
              ${mascot(hx, 112)}
              <div class="stack">
                <label class="hp-hm-name"><b>House name</b><input id="hm-name" maxlength="24" value="${esc(x.name)}" /></label>
                <div class="row nowrap">
                  <label class="btn small" for="hm-file">Upload a picture</label>
                  <input id="hm-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
                  ${x.img ? `<button class="btn small" id="hm-noimg">Use a drawing instead</button>` : ""}
                </div>
                <p class="muted small">A picture is cropped to the circle.</p>
              </div>
            </div>
            <div><b>Color</b>
              <div class="hp-hm-colors">${HOUSE_COLORS.map((c) => `<button class="hp-sw${c === hx.color ? " on" : ""}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join("")}
                <label class="hp-sw-any">Any color <input type="color" id="hm-color" value="${hx.color.toLowerCase()}" /></label></div>
            </div>
            <div><b>Mascot</b>${x.img ? ` <span class="muted small">(pick one to use it instead of your picture)</span>` : ""}
              <div class="hp-hm-grid">${MASCOT_IDS.map((m) => `<button class="hp-hm-m${!x.img && m === x.mascot ? " on" : ""}" data-m="${m}" title="${esc(MASCOTS[m].name)}">${mascotSVG(m, hx.color, 120)}<span>${esc(MASCOTS[m].name)}</span></button>`).join("")}</div>
            </div>
            ${draft.length > 1 ? `<div class="row">${groupsIn(x.id) ? `<span class="muted small">To remove this house, move or delete its groups first.</span>` : `<button class="btn small danger" id="hm-del">Remove this house</button>`}</div>` : ""}
          </div>
        </div>
        <div class="row"><button class="btn primary" id="hm-save">Save houses</button><button class="btn" id="hm-cancel">Cancel</button></div>`;
      if (box) box.scrollTop = top;
      const q = (id) => document.getElementById(id);
      q("hm-cancel").onclick = closeModal;
      q("hm-name").oninput = (e) => { x.name = e.target.value; const it = document.querySelector(`[data-sel="${x.id}"] span`); if (it) it.textContent = e.target.value; };
      document.querySelectorAll("[data-sel]").forEach((b) => (b.onclick = () => { sel = b.dataset.sel; paint(); }));
      document.querySelectorAll("[data-color]").forEach((b) => (b.onclick = () => { x.color = b.dataset.color; paint(); }));
      q("hm-color").onchange = (e) => { x.color = e.target.value.toUpperCase(); paint(); };
      document.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { x.mascot = b.dataset.m; x.img = ""; paint(); }));
      if (q("hm-noimg")) q("hm-noimg").onclick = () => { x.img = ""; paint(); };
      q("hm-file").onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try { x.img = await circlePicture(f, look(x).tint); paint(); }
        catch { toast("That picture couldn't be opened. Try a PNG or JPG."); }
      };
      if (q("hm-add")) q("hm-add").onclick = () => {
        const id = HOUSE_IDS.find((i) => !draft.some((y) => y.id === i));
        const used = draft.map((y) => y.color);
        draft.push({ id, name: "New house", color: HOUSE_COLORS.find((c) => !used.includes(c)) || "#9246DD", mascot: MASCOT_IDS.find((m) => !draft.some((y) => y.mascot === m)) || "bear", img: "" });
        sel = id; paint();
        setTimeout(() => { const n = q("hm-name"); if (n) { n.focus(); n.select(); } }, 30);
      };
      if (q("hm-del")) q("hm-del").onclick = () => { draft = draft.filter((y) => y.id !== x.id); sel = draft[0].id; paint(); };
      q("hm-save").onclick = async () => {
        const out = draft.map((y) => ({ id: y.id, name: String(y.name).trim().slice(0, 24) || "House", color: y.color, mascot: y.mascot, img: y.img || "" }));
        const r = await api.hpSaveHouses(code, pin, out);
        if (!r?.ok) return fail(r);
        setHouses(out); closeModal(); toast("Houses saved."); load();
      };
    }
    openModal(`<div class="stack hp-houses-modal" id="hm-root"></div>`);
    paint();
  }

  function showEntries(g, isThis) {
    const h = houseOf(g.house);
    openModal(`<div class="stack hp-entries-modal">
      <h2>${esc(h.name)} · ${esc(g.name)}</h2>
      <p class="muted small">Week of ${esc(weekLabel(d.week_start))}. Each kid gets one entry a week. Use "Open again" if someone made a mistake.</p>
      <div class="hp-entries">${g.students.length ? g.students.map((s) => `
        <div class="hp-entry"><span>${esc(s.name)}</span>
          <span class="hp-tag ${s.points != null ? "done" : "todo"}">${s.points != null ? s.points + " pts" : "Needs points"}</span>
          ${s.points != null && isThis ? `<button class="btn small" data-reopen="${esc(s.id)}" data-name="${esc(s.name)}">Open again</button>` : `<span></span>`}
        </div>`).join("") : `<p class="muted">No names yet. Click Edit to add them.</p>`}</div>
      <div class="row"><button class="btn" data-close>Done</button></div>
    </div>`);
    document.querySelectorAll("[data-reopen]").forEach((b) => (b.onclick = async () => {
      const r = await api.hpReopen(code, pin, b.dataset.reopen);
      if (!r?.ok) return fail(r);
      toast(`${b.dataset.name} can enter again.`);
      const s = g.students.find((x) => x.id === b.dataset.reopen); if (s) s.points = null;
      closeModal(); showEntries(g, isThis); load();
    }));
  }

  function editGroup(g) {
    const h = houseOf(g.house);
    const sameHouse = d.groups.filter((x) => x.house === g.house).length;
    openModal(`<form class="stack hp-edit" id="g-form">
      <h2>${g.id ? "Edit group" : "Add a group"}</h2>
      <label>House
        <select id="g-house">${HOUSES.map((x) => `<option value="${x.id}"${x.id === h.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <label>Group name
        <input id="g-name" maxlength="40" value="${esc(g.name || (g.id ? "" : "Group " + (sameHouse + 1)))}" placeholder="Group 3" /></label>
      <label>Kids in this group, one per line
        <textarea id="g-kids" rows="10" placeholder="Maya R.&#10;Leo T.&#10;Sofía M.">${esc((g.students || []).map((s) => s.name).join("\n"))}</textarea></label>
      <p class="muted small">Use first names and a last initial. Paste a whole list at once. Taking a name off hides it, but its points still count for the house.</p>
      <p class="err" id="g-err"></p>
      <div class="row">
        <button class="btn primary" type="submit">Save group</button>
        <button class="btn" type="button" data-close>Cancel</button>
        ${g.id ? `<button class="btn danger" type="button" id="g-del">Delete group</button>` : ""}
      </div>
    </form>`);
    document.getElementById("g-form").onsubmit = async (e) => {
      e.preventDefault();
      const names = document.getElementById("g-kids").value.split(/\r?\n/).map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
      if (names.length > 60) { document.getElementById("g-err").textContent = "A group can have up to 60 kids."; return; }
      const pool = [...(g.students || [])];
      const students = names.map((nm) => {
        const i = pool.findIndex((s) => s.name.toLowerCase() === nm.toLowerCase());
        const id = i >= 0 ? pool.splice(i, 1)[0].id : null;
        return { id, name: nm };
      });
      const house = document.getElementById("g-house").value;
      const r = await api.hpSaveGroup(code, pin, { id: g.id || null, house, name: document.getElementById("g-name").value, sort: g.sort ?? sameHouse + 1, students });
      if (!r?.ok) { document.getElementById("g-err").textContent = HP_ERRORS[r?.error] || ctx.ERRORS[r?.error] || ctx.ERRORS.network; return; }
      closeModal(); toast("Group saved."); load();
    };
    const del = document.getElementById("g-del");
    if (del) del.onclick = () => { closeModal(); confirmModal(`Delete ${esc(h.name)} · ${esc(g.name)}, its names and their points?`, "Delete group", async () => {
      const r = await api.hpDeleteGroup(code, pin, g.id); r?.ok ? (toast("Group deleted."), load()) : fail(r);
    }); };
  }

  host.innerHTML = `<div class="loading">⭐ Loading…</div>`;
  load();
  const timer = setInterval(() => { if (!document.hidden && !week && isVisible()) load(); }, 30000);
  return { refresh: load, stop: () => { stopped = true; clearInterval(timer); } };
}

/* -------------------------------- printout ------------------------------ */
async function printView(ctx, code, groupId, wk) {
  const { $app, esc, applyTheme, THEMES, api, toast } = ctx;
  applyTheme(THEMES.STEMstarters);
  const [r] = await Promise.all([api.hpAdminGet(code, pinOf(ctx, code), wk || null), loadHouses(api, code)]);
  if (!r?.ok) { $app.innerHTML = `<div class="center-card card"><h2>${esc(ctx.ERRORS[r?.error] || ctx.ERRORS.network)}</h2></div>`; return; }
  const g = r.groups.find((x) => x.id === groupId);
  if (!g) { $app.innerHTML = `<div class="center-card card"><h2>${esc(HP_ERRORS.group_not_found)}</h2></div>`; return; }
  const h = houseOf(g.house);
  const miss = g.students.filter((s) => s.points == null);
  const total = g.students.reduce((a, s) => a + (s.points || 0), 0);
  document.title = `Missing points — ${h.name} · ${g.name}`;
  $app.innerHTML = `
    <div class="hp-print">
      <div class="row no-print"><button class="btn primary" id="pr-go">Print</button><button class="btn" id="pr-close">Close</button></div>
      <header class="hp-print-head">
        <div><div class="hp-print-kicker">House Points · Missing this week</div><h1>${esc(h.name)} · ${esc(g.name)}</h1></div>
        <div class="hp-print-meta">Week of ${esc(weekLabel(r.week_start))}<br>Leader: ______________________</div>
      </header>
      <div class="hp-print-stats">
        <div><b>${g.students.length - miss.length} of ${g.students.length}</b><span>students entered points</span></div>
        <div><b>${total}</b><span>${esc(g.name)} points so far</span></div>
        <div><b>${miss.length}</b><span>still missing</span></div>
      </div>
      <h2>Still missing points</h2>
      ${miss.length ? `<table class="hp-print-table">
        <thead><tr><th scope="col" style="width:46%">Student</th><th scope="col" style="width:27%">Points</th><th scope="col" style="width:27%">Entered (initials)</th></tr></thead>
        <tbody>${miss.map((s) => `<tr><th scope="row">${esc(s.name)}</th><td></td><td></td></tr>`).join("")}</tbody>
      </table>
      <p>Write in each student's points, then have them enter on the ${esc(g.name)} page, or ask a leader to help.</p>`
      : `<p class="hp-print-all">Everyone in this group has entered points this week. 🎉</p>`}
      <p class="hp-print-foot">Printed from House Points · ${esc(new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }))}</p>
    </div>`;
  document.getElementById("pr-go").onclick = () => window.print();
  document.getElementById("pr-close").onclick = () => { window.close(); setTimeout(() => ctx.go(`/${code}/admin`), 200); };
  void toast;
}
