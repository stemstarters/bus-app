/* =====================================================================
   House Points — part of Dismissal Magic
     /CODE/points            → pick your house, then your group
     /CODE/points/<group>    → kid page: tap your name, type your points
     /CODE/points/admin      → group leaders (school PIN): groups, kids, max points
     /CODE/points/print/<g>  → printable "still missing points" list
   Five houses. One entry per kid per week, up to the week's max.
   ===================================================================== */

export const HOUSES = [
  { id: "phoenixes", name: "Phoenixes", color: "#F2793A", tint: "#FFEDE2", dark: "#A3420F",
    d: "M24 42c-9 0-14-7-12-15 1-5 5-7 6-12 3 4 2 8 5 10 1-6 4-11 9-15 0 7 6 11 6 19 0 8-6 13-14 13z" },
  { id: "falcons", name: "Falcons", color: "#4C8DF0", tint: "#E7F1FF", dark: "#1d4e89",
    d: "M4 18c10-2 16 2 20 8 4-8 12-12 20-10-6 3-9 8-10 14-2 7-8 10-14 8 2-4 1-8-3-11-4-3-9-6-13-9z" },
  { id: "turtles", name: "Turtles", color: "#2b9348", tint: "#d8f3dc", dark: "#1b4332",
    d: "M8 30c0-9 7-16 16-16s16 7 16 16zM14 30l4-9h12l4 9M24 14v7M12 30l-3 6M36 30l3 6" },
  { id: "dolphins", name: "Dolphins", color: "#2FC2A3", tint: "#E1FBF5", dark: "#13806B",
    d: "M6 30c6-12 20-18 34-12l-6 3c4 2 6 6 6 10-6-4-12-4-18-2-6 2-12 3-16 1zM24 18l4-8 4 9" },
  { id: "lions", name: "Lions", color: "#F8C631", tint: "#FFF6D6", dark: "#7A5A00",
    d: "M24 10a14 14 0 1 0 .01 0M18 22h.01M30 22h.01M20 30q4 3 8 0M24 4v4M10 10l3 3M38 10l-3 3M4 24h4M44 24h-4" },
];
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
function mascot(h, size = 64, i = 0) {
  return `<span class="hp-mascot" style="--hc:${h.color};--ht:${h.tint};width:${size}px;height:${size}px;transform:rotate(${TILT[i % 5]}deg)" aria-hidden="true">
    <svg viewBox="0 0 48 48" width="${Math.round(size * 0.56)}" height="${Math.round(size * 0.56)}" fill="none" stroke="${h.dark}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="${h.d}"/></svg></span>`;
}
const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/* ================================ ROUTER ================================ */
export function renderPoints(ctx, r) {
  const view = (r.pview || "").toLowerCase();
  if (view === "admin") return leaderGate(ctx, r.code, () => leaderPanel(ctx, r.code));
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
  const [r, school] = await Promise.all([api.hpHouses(code), api.getSchool(code).catch(() => null)]);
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
          right: house ? `<button class="btn small light" id="hp-back">← Houses</button>` : `<a class="btn small light" href="/${esc(code)}/points/admin">Group leaders</a>` })}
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
    const r = await api.hpGroup(code, groupId);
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

/* ------------------------------ leader panel ----------------------------- */
async function leaderPanel(ctx, code) {
  const { $app, esc, headBlock, applyTheme, THEMES, api, store, sess, demoBanner, openModal, closeModal, confirmModal, toast, go } = ctx;
  applyTheme(THEMES.STEMstarters);
  document.title = "House Points — group leaders";
  const pin = pinOf(ctx, code);
  let d = null, week = null, open = new Set(), timer = null, maxDraft = null;
  ctx.setCleanup(() => clearInterval(timer));
  const signOut = () => { sess.del("buspin:" + code); store.del("buspin:" + code); clearInterval(timer); go(`/${code}/points/admin`); };

  async function load() {
    const r = await api.hpAdminGet(code, pin, week);
    if (!r?.ok) {
      if (r?.error === "bad_pin" || r?.error === "locked") return signOut();
      toast(HP_ERRORS[r?.error] || ctx.ERRORS[r?.error] || ctx.ERRORS.network);
      return;
    }
    d = r;
    if (maxDraft == null) maxDraft = d.max;
    draw();
  }
  const fail = (r) => toast(HP_ERRORS[r?.error] || ctx.ERRORS[r?.error] || ctx.ERRORS.network);

  function draw() {
    if (document.querySelector(".modal-back")) return;
    const isThis = d.week_start === d.this_week;
    const all = d.groups.flatMap((g) => g.students);
    const doneAll = all.filter((s) => s.points != null).length;
    $app.innerHTML = `${demoBanner()}
      <div class="page hp hp-admin">
        ${headBlock({ compact: true, pill: `House Points · Group leaders · ${esc(code)}`, title: "House Points",
          right: `<div class="row">
            <a class="btn small light" href="/${esc(code)}/points">Kid pages</a>
            <a class="btn small light" href="/${esc(code)}/admin">School Dashboard</a>
            <button class="btn small light" id="hp-out">Sign out</button></div>` })}
        ${!d.enabled ? `<div class="message">House Points is turned off, so kid pages are closed. <button class="btn small" id="hp-on">Turn it on</button></div>` : ""}
        <div class="hp-admin-top">
          <section class="card hp-max">
            <h2>Most points per student</h2>
            <p class="muted small">Kids can't type a number higher than this on the number pad.</p>
            <div class="row nowrap hp-stepper">
              <button class="icon-btn" id="mx-down" aria-label="Lower the max">−</button>
              <input id="mx" type="number" inputmode="numeric" min="1" max="999" value="${maxDraft}" aria-label="Most points per student" />
              <button class="icon-btn" id="mx-up" aria-label="Raise the max">+</button>
            </div>
            <label>For
              <select id="mx-scope">
                <option value="week"${d.week_max_set ? " selected" : ""}>This week only (${esc(weekLabel(d.this_week))})</option>
                <option value="always"${d.week_max_set ? "" : " selected"}>Every week until I change it</option>
              </select></label>
            <button class="btn primary" id="mx-save">Save max</button>
            <p class="muted small">Right now: up to <b>${d.max}</b> this week${d.week_max_set ? ` (normally ${d.max_default})` : ""}.</p>
          </section>
          <section class="card hp-week">
            <h2>Week</h2>
            <div class="row nowrap hp-weekpick">
              <button class="icon-btn" id="wk-prev" aria-label="Previous week">‹</button>
              <div class="hp-weeklabel"><b>${esc(weekLabel(d.week_start))}</b><span class="muted small">${isThis ? "This week" : "Past week"}</span></div>
              <button class="icon-btn" id="wk-next" aria-label="Next week" ${isThis ? "disabled" : ""}>›</button>
            </div>
            <p class="hp-big"><b>${doneAll}</b> of ${all.length} kids entered</p>
            <p class="muted small">Each kid gets one entry a week. Use "Open again" if someone made a mistake.</p>
          </section>
        </div>
        ${HOUSES.map((h, hi) => {
          const groups = d.groups.filter((g) => g.house === h.id);
          const pts = groups.reduce((a, g) => a + g.students.reduce((b, s) => b + (s.points || 0), 0), 0);
          return `<section class="card hp-house-sec" style="--hc:${h.color}">
            <div class="row spread">
              <div class="row nowrap">${mascot(h, 56, hi)}<h2>${esc(h.name)}</h2><span class="hp-tag done">${pts} pts</span></div>
              <button class="btn small" data-add="${h.id}">+ Add a group</button>
            </div>
            ${groups.length ? groups.map((g) => {
              const miss = g.students.filter((s) => s.points == null).length;
              const isOpen = open.has(g.id);
              return `<div class="hp-grow">
                <div class="row spread">
                  <button class="hp-gname linklike" data-toggle="${esc(g.id)}" aria-expanded="${isOpen}">${isOpen ? "▾" : "▸"} ${esc(g.name)}</button>
                  <span class="hp-tag ${miss ? "todo" : "done"}">${g.students.length - miss} of ${g.students.length} entered</span>
                  <div class="row">
                    <a class="btn small" href="/${esc(code)}/points/${esc(g.id)}" target="_blank" rel="noopener">Kid page ↗</a>
                    <a class="btn small" href="/${esc(code)}/points/print/${esc(g.id)}${isThis ? "" : "?w=" + d.week_start}" target="_blank" rel="noopener">Print missing</a>
                    <button class="btn small" data-edit="${esc(g.id)}">Edit</button>
                  </div>
                </div>
                ${isOpen ? `<div class="hp-entries">${g.students.length ? g.students.map((s) => `
                  <div class="hp-entry"><span>${esc(s.name)}</span>
                    <span class="hp-tag ${s.points != null ? "done" : "todo"}">${s.points != null ? s.points + " pts" : "Needs points"}</span>
                    ${s.points != null && isThis ? `<button class="btn small" data-reopen="${esc(s.id)}" data-name="${esc(s.name)}">Open again</button>` : ""}
                  </div>`).join("") : `<p class="muted">No names yet. Click Edit to add them.</p>`}</div>` : ""}
              </div>`;
            }).join("") : `<p class="muted">No groups yet.</p>`}
          </section>`;
        }).join("")}
        <section class="card hp-danger">
          <h2>End of the year</h2>
          <p class="muted">Clear points when a new year starts. Removing everything also deletes every group and name.</p>
          <div class="row">
            ${d.enabled ? `<button class="btn" id="hp-off">Turn House Points off</button>` : ""}
            <button class="btn danger" id="rs-points">Clear all points</button>
            <button class="btn danger" id="rs-all">Remove all groups and names</button>
          </div>
        </section>
      </div>`;
    wire();
  }

  function wire() {
    const $ = (id) => document.getElementById(id);
    $("hp-out").onclick = signOut;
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
    $app.querySelectorAll("[data-toggle]").forEach((b) => (b.onclick = () => { const id = b.dataset.toggle; open.has(id) ? open.delete(id) : open.add(id); draw(); }));
    $app.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => editGroup({ house: b.dataset.add, name: "", students: [] })));
    $app.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => editGroup(d.groups.find((g) => g.id === b.dataset.edit))));
    $app.querySelectorAll("[data-reopen]").forEach((b) => (b.onclick = () => confirmModal(`Let ${esc(b.dataset.name)} enter points again this week? Their current entry is removed.`, "Open again", async () => {
      const r = await api.hpReopen(code, pin, b.dataset.reopen); r?.ok ? (toast("Opened. They can enter again."), load()) : fail(r);
    })));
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
      open.add(r.id);
      closeModal(); toast("Group saved."); load();
    };
    const del = document.getElementById("g-del");
    if (del) del.onclick = () => { closeModal(); confirmModal(`Delete ${esc(h.name)} · ${esc(g.name)}, its names and their points?`, "Delete group", async () => {
      const r = await api.hpDeleteGroup(code, pin, g.id); r?.ok ? (toast("Group deleted."), load()) : fail(r);
    }); };
  }

  $app.innerHTML = `<div class="loading">⭐ Loading…</div>`;
  await load();
  timer = setInterval(() => { if (!document.hidden && !week) load(); }, 30000);
}

/* -------------------------------- printout ------------------------------ */
async function printView(ctx, code, groupId, wk) {
  const { $app, esc, applyTheme, THEMES, api, toast } = ctx;
  applyTheme(THEMES.STEMstarters);
  const r = await api.hpAdminGet(code, pinOf(ctx, code), wk || null);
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
  document.getElementById("pr-close").onclick = () => { window.close(); setTimeout(() => ctx.go(`/${code}/points/admin`), 200); };
  void toast;
}
