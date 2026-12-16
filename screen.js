/* =====================================================================
   School screen — the hallway TV, part of Dismissal Magic
     /CODE/screen   → the TV page. It only shows; there are no controls.
   Leaders choose what it shows in the School Dashboard's "School screen"
   tab (school code + PIN):
     • Morning news (a YouTube, Google Drive or Google Slides link) for a set time
     • House Points standings
     • Announcements (big slide + a ticker along the bottom)
     • Dismissal Magic for one grade (or all) from a set time to the end of the day
   ===================================================================== */
import { HOUSES } from "./points.js";

export const SCREEN_DEFAULTS = {
  show: { news: true, points: true, announcements: true, dismissal: true },
  news_url: "",
  news_start: "07:30",
  news_end: "09:00",
  dismissal_start: "14:30",
  dismissal_group: "all",
  announcements: [], // { id, text, until: "YYYY-MM-DD" | "" }
};
const SC_ERRORS = { screen_invalid: "That didn't save. Try a shorter announcement." };

export function withDefaults(data) {
  const d = data && typeof data === "object" ? data : {};
  return {
    ...SCREEN_DEFAULTS, ...d,
    show: { ...SCREEN_DEFAULTS.show, ...(d.show || {}) },
    announcements: Array.isArray(d.announcements) ? d.announcements.filter((a) => a && a.text) : [],
  };
}

/* ----------------------------------- API -------------------------------- */
export function liveScreenApi(rpc) {
  return {
    screenGet: (code) => rpc("sc_get_screen", { p_code: code }),
    screenAdminGet: (code, pin) => rpc("sc_admin_get", { p_code: code, p_pin: pin }),
    screenSave: (code, pin, data) => rpc("sc_admin_save", { p_code: code, p_pin: pin, p_data: data }),
  };
}
export function demoScreenApi(store, checkPin, getSchool) {
  const key = (c) => "scdemo:" + c;
  return {
    async screenGet(code) { return (await getSchool(code)) ? { ok: true, data: store.get(key(code)) || {} } : { ok: false, error: "not_found" }; },
    async screenAdminGet(code, pin) { const r = await checkPin(code, pin); return r?.ok ? { ok: true, data: store.get(key(code)) || {} } : r; },
    async screenSave(code, pin, data) {
      const r = await checkPin(code, pin); if (!r?.ok) return r;
      if (JSON.stringify(data).length > 20000) return { ok: false, error: "screen_invalid" };
      store.set(key(code), data); return { ok: true, data };
    },
  };
}

/* --------------------------------- helpers ------------------------------ */
const pad = (n) => String(n).padStart(2, "0");
const hhmm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const todayIso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nice = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
const activeAnns = (cfg) => cfg.announcements.filter((a) => !a.until || a.until >= todayIso());
const rid = () => "a" + Math.random().toString(36).slice(2, 9);

// What the TV shows right now.
export function screenMode(cfg, now = new Date()) {
  const t = hhmm(now);
  if (cfg.show.dismissal && t >= cfg.dismissal_start) return "dismissal";
  if (cfg.show.news && cfg.news_url && t >= cfg.news_start && t < cfg.news_end) return "news";
  return "day";
}

// A link the TV can show in a frame: YouTube, Google Drive video or Google Slides.
function newsEmbed(raw, parseVideo) {
  let u; try { u = new URL(String(raw || "").trim()); } catch { return null; }
  const slides = /^\/presentation\/d\/([\w-]+)/.exec(u.pathname);
  if (u.hostname === "docs.google.com" && slides) return `https://docs.google.com/presentation/d/${slides[1]}/embed?start=true&loop=true&delayms=10000`;
  const v = parseVideo(raw);
  if (v?.kind === "yt") return v.id
    ? `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&mute=1&playsinline=1${v.list ? "&list=" + v.list : ""}${v.start ? "&start=" + v.start : ""}`
    : `https://www.youtube-nocookie.com/embed/videoseries?list=${v.list}&autoplay=1&mute=1`;
  if (v?.kind === "drive") return `https://drive.google.com/file/d/${v.id}/preview`;
  return null;
}

/* =============================== THE TV PAGE ============================== */
export async function renderScreen(ctx, code) {
  const { $app, esc, api, applyTheme, THEMES, ERRORS } = ctx;
  applyTheme(THEMES.STEMstarters);
  document.title = "School screen";
  $app.innerHTML = `<div class="loading">📺 Loading…</div>`;
  let school = null, cfg = null, totals = null, mode = null, slide = 0, slideKey = "";
  const preview = new URLSearchParams(location.search).has("preview");

  async function fetchAll() {
    const [s, c, t] = await Promise.all([
      api.getSchool(code).catch(() => null),
      api.screenGet(code).catch(() => null),
      api.hpTotals ? api.hpTotals(code).catch(() => null) : null,
    ]);
    if (!s || c?.ok === false) { $app.innerHTML = `<div class="center-card card"><h2>${esc(ERRORS.not_found)}</h2></div>`; return false; }
    school = s; cfg = withDefaults(c?.data); totals = t?.ok && t.enabled ? t.totals : null;
    applyTheme(s.settings.theme);
    document.title = `${s.settings.name} · School screen`;
    return true;
  }

  function daySlides() {
    const list = [];
    if (cfg.show.points && totals) list.push("points");
    if (cfg.show.announcements && activeAnns(cfg).length) list.push("announcements");
    return list.length ? list : ["welcome"];
  }

  function shell() {
    $app.innerHTML = `<div class="tv ${preview ? "preview" : ""}" id="tv">
      <header class="tv-head">
        <div><div class="tv-pill">${esc(school.settings.name)}</div><h1 id="tv-title"></h1></div>
        <div class="tv-clock" id="tv-clock"></div>
      </header>
      <main class="tv-main" id="tv-main"></main>
      <footer class="tv-ticker" id="tv-ticker" hidden><div class="tv-ticker-run" id="tv-ticker-run"></div></footer>
    </div>`;
  }

  function drawClock() {
    const el = document.getElementById("tv-clock");
    if (el) el.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function drawTicker() {
    const el = document.getElementById("tv-ticker"), run = document.getElementById("tv-ticker-run");
    const anns = cfg.show.announcements && mode !== "dismissal" ? activeAnns(cfg) : [];
    el.hidden = !anns.length;
    const txt = anns.map((a) => esc(a.text)).join(`<span class="tv-dot">★</span>`);
    if (run.dataset.txt !== txt) { run.dataset.txt = txt; run.innerHTML = `<span>${txt}</span><span aria-hidden="true">${txt}</span>`; }
  }

  function drawMain(force) {
    const slides = daySlides();
    const which = mode === "day" ? slides[slide % slides.length] : mode;
    const key = which + "|" + (which === "points" ? JSON.stringify(totals) : which === "announcements" ? JSON.stringify(activeAnns(cfg)) : which === "news" ? cfg.news_url : which === "dismissal" ? cfg.dismissal_group : "");
    if (!force && key === slideKey) return;
    slideKey = key;
    const main = document.getElementById("tv-main"), title = document.getElementById("tv-title");
    const date = new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
    if (which === "news") {
      const src = newsEmbed(cfg.news_url, ctx.parseVideo);
      title.textContent = "Morning news";
      main.innerHTML = src
        ? `<iframe class="tv-frame" src="${esc(src)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Morning news"></iframe>`
        : `<div class="tv-card tv-center"><p>The morning news link can't be shown here. Use a YouTube, Google Drive or Google Slides link.</p></div>`;
    } else if (which === "dismissal") {
      const g = school.settings.groups.find((x) => x.id === cfg.dismissal_group);
      title.textContent = `Dismissal${g ? " · " + g.name : ""}`;
      main.innerHTML = `<iframe class="tv-frame dm" src="/${esc(code)}?g=${encodeURIComponent(cfg.dismissal_group || "all")}&tv=1" title="Dismissal Magic"></iframe>`;
    } else if (which === "points") {
      const rows = HOUSES.map((h) => ({ h, n: totals?.[h.id] || 0 })).sort((a, b) => b.n - a.n);
      const top = Math.max(1, ...rows.map((r) => r.n));
      title.textContent = "House Points this week";
      main.innerHTML = `<div class="tv-card tv-points">${rows.map(({ h, n }, i) => `
        <div class="tv-prow" style="--hc:${h.color};--ht:${h.tint}">
          <span class="tv-rank">${i + 1}</span>
          <span class="tv-hdot"><svg viewBox="0 0 48 48" fill="none" stroke="${h.dark}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${h.d}"/></svg></span>
          <span class="tv-hname">${esc(h.name)}</span>
          <span class="tv-bar"><span style="width:${Math.round((n / top) * 100)}%"></span></span>
          <b class="tv-pts">${n.toLocaleString()}</b>
        </div>`).join("")}</div>`;
    } else if (which === "announcements") {
      title.textContent = "Announcements";
      main.innerHTML = `<div class="tv-card tv-anns">${activeAnns(cfg).slice(0, 6).map((a) => `<div class="tv-ann">${esc(a.text)}</div>`).join("")}</div>`;
    } else {
      title.textContent = "Welcome!";
      main.innerHTML = `<div class="tv-card tv-center"><p class="tv-date">${esc(date)}</p></div>`;
    }
  }

  function tick(forceMain) {
    const m = screenMode(cfg);
    if (m !== mode) { mode = m; slide = 0; forceMain = true; }
    drawClock(); drawTicker(); drawMain(forceMain);
  }

  if (!(await fetchAll())) return;
  shell(); tick(true);
  const t1 = setInterval(drawClock, 1000 * 5);
  const t2 = setInterval(() => { if (mode === "day") { slide++; drawMain(); } else tick(); }, 15000);
  const t3 = setInterval(async () => { if (await fetchAll()) tick(); }, 60000);
  ctx.setCleanup(() => { clearInterval(t1); clearInterval(t2); clearInterval(t3); });
}

/* ===================== "School screen" tab in the Dashboard ===================== */
export function mountScreenTab(ctx, code, pin, host, { onBadPin }) {
  const { esc, api, toast, openModal } = ctx;
  let cfg = null, groups = [], stopped = false, saveTimer = null, ro = null;
  const tvUrl = `${location.origin}/${code}/screen`;

  async function load() {
    const [r, s] = await Promise.all([api.screenAdminGet(code, pin), api.getSchool(code).catch(() => null)]);
    if (stopped) return;
    if (!r?.ok) {
      if (r?.error === "bad_pin" || r?.error === "locked") return onBadPin();
      host.innerHTML = `<div class="card"><p>${esc(ctx.ERRORS[r?.error] || ctx.ERRORS.network)}</p><button class="btn small" id="sc-retry">Try again</button></div>`;
      host.querySelector("#sc-retry").onclick = load;
      return;
    }
    cfg = withDefaults(r.data);
    groups = s?.settings?.groups || [];
    draw();
  }

  async function save(msg = "Saved.") {
    const r = await api.screenSave(code, pin, cfg);
    if (!r?.ok) {
      if (r?.error === "bad_pin" || r?.error === "locked") return onBadPin();
      return toast(SC_ERRORS[r?.error] || ctx.ERRORS[r?.error] || ctx.ERRORS.network);
    }
    if (msg) toast(msg);
    const f = host.querySelector("#sc-preview"); if (f) f.src = f.src; // refresh the preview
    const n = host.querySelector("#sc-when"); if (n) n.innerHTML = whenText();
  }
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => save(null), 700); };
  const whenText = () => `Morning news ${cfg.show.news && cfg.news_url ? `from ${esc(nice(cfg.news_start))} to ${esc(nice(cfg.news_end))}` : "is off"}. Dismissal ${cfg.show.dismissal ? `at ${esc(nice(cfg.dismissal_start))}` : "is off"}.`;

  const toggle = (id, label, sub, extra = "") => `
    <div class="sc-row ${cfg.show[id] ? "" : "off"}">
      <label class="sc-switch"><input type="checkbox" data-show="${id}" ${cfg.show[id] ? "checked" : ""} /><span></span>
        <span class="sc-what"><b>${label}</b><span class="muted small">${sub}</span></span></label>
      ${extra ? `<div class="sc-extra">${extra}</div>` : ""}
    </div>`;

  function draw() {
    const anns = cfg.announcements;
    const today = todayIso();
    host.innerHTML = `<div class="sc-grid">
      <section class="card sc-card sc-show">
        <h2>What the TV shows</h2>
        <p class="muted small">Turn on what you want. Classrooms and hallway TVs only see the result.</p>
        ${toggle("news", "Morning news", "A YouTube, Google Drive or Google Slides link", `
          <input id="sc-news" type="url" placeholder="Paste the news link" value="${esc(cfg.news_url)}" />
          <div class="row sc-times"><label>From <input type="time" id="sc-ns" value="${esc(cfg.news_start)}" /></label><label>to <input type="time" id="sc-ne" value="${esc(cfg.news_end)}" /></label></div>`)}
        ${toggle("points", "House Points standings", "This week's totals for the five houses")}
        ${toggle("announcements", "Announcements", "A slide, plus a ticker along the bottom")}
        ${toggle("dismissal", "Dismissal Magic", "Takes over the TV until the end of the day", `
          <div class="row sc-times"><label>Starts at <input type="time" id="sc-ds" value="${esc(cfg.dismissal_start)}" /></label>
          <label>Show <select id="sc-dg"><option value="all">All grades</option>${groups.map((g) => `<option value="${esc(g.id)}"${cfg.dismissal_group === g.id ? " selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label></div>`)}
        <p class="muted small sc-order">During the day, House Points and Announcements take turns every 15 seconds.</p>
      </section>
      <section class="card sc-card sc-anns">
        <div class="row spread nowrap"><h2>Announcements</h2></div>
        <form class="sc-add" id="sc-add">
          <input id="sc-text" maxlength="140" placeholder="Picture day is Friday" aria-label="New announcement" />
          <div class="row"><label class="small">Show until <input type="date" id="sc-until" min="${today}" /></label>
          <button class="btn small primary" type="submit">+ Add</button></div>
        </form>
        <div class="sc-list">${anns.length ? anns.map((a) => `
          <div class="sc-ann ${a.until && a.until < today ? "old" : ""}">
            <span>${esc(a.text)}</span>
            <span class="small muted">${a.until ? (a.until < today ? "Ended" : "Until " + esc(new Date(a.until + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" }))) : "No end date"}</span>
            <button class="icon-btn small" data-del="${esc(a.id)}" aria-label="Remove ${esc(a.text)}">×</button>
          </div>`).join("") : `<p class="muted">No announcements yet.</p>`}</div>
      </section>
      <section class="sc-card sc-tv">
        <h2>On the TV right now</h2>
        <div class="sc-frame"><iframe id="sc-preview" src="/${esc(code)}/screen?preview=1" title="Preview of the hallway TV" tabindex="-1"></iframe></div>
        <p class="muted small" id="sc-when">${whenText()}</p>
        <a class="btn primary" href="/${esc(code)}/screen" target="_blank" rel="noopener">Open on the hallway TV ↗</a>
        <button class="btn small" id="sc-link">Copy the TV link</button>
      </section>
    </div>`;
    wire();
    // Shrink the 1280×720 TV page to fit the preview box.
    const box = host.querySelector(".sc-frame"), fr = host.querySelector("#sc-preview");
    const fit = () => { if (box.clientWidth) fr.style.transform = `scale(${(box.clientWidth - 20) / 1280})`; };
    ro?.disconnect(); ro = new ResizeObserver(fit); ro.observe(box); fit();
  }

  function wire() {
    const $ = (id) => host.querySelector("#" + id);
    host.querySelectorAll("[data-show]").forEach((c) => (c.onchange = () => { cfg.show[c.dataset.show] = c.checked; c.closest(".sc-row").classList.toggle("off", !c.checked); save(); }));
    $("sc-news").oninput = () => { cfg.news_url = $("sc-news").value.trim(); saveSoon(); };
    $("sc-news").onchange = () => {
      const v = $("sc-news").value.trim();
      if (v && !newsEmbed(v, ctx.parseVideo)) toast("That link may not play on the TV. Use a YouTube, Google Drive or Google Slides link.");
    };
    const time = (id, k) => ($(id).onchange = () => { if ($(id).value) { cfg[k] = $(id).value; save(); } });
    time("sc-ns", "news_start"); time("sc-ne", "news_end"); time("sc-ds", "dismissal_start");
    $("sc-dg").onchange = () => { cfg.dismissal_group = $("sc-dg").value; save(); };
    $("sc-add").onsubmit = (e) => {
      e.preventDefault();
      const text = $("sc-text").value.trim().replace(/\s+/g, " ").slice(0, 140);
      if (!text) return;
      if (cfg.announcements.length >= 30) return toast("That's a lot of announcements. Remove an old one first.");
      cfg.announcements.push({ id: rid(), text, until: $("sc-until").value || "" });
      save("Announcement added."); draw();
    };
    host.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
      cfg.announcements = cfg.announcements.filter((a) => a.id !== b.dataset.del);
      save("Announcement removed."); draw();
    }));
    $("sc-link").onclick = async () => {
      try { await navigator.clipboard.writeText(tvUrl); toast("TV link copied."); }
      catch { openModal(`<h2>Hallway TV link</h2><p><code>${esc(tvUrl)}</code></p><div class="row"><button class="btn" data-close>Done</button></div>`); }
    };
  }

  host.innerHTML = `<div class="loading">📺 Loading…</div>`;
  load();
  return { refresh: () => { if (!document.activeElement || !host.contains(document.activeElement)) load(); }, stop: () => { stopped = true; clearTimeout(saveTimer); ro?.disconnect(); } };
}
