// Local preview only (injected by tools/serve.mjs, never published).
// A panel at the bottom right to try paper, link colour and accent on the real page.
// Choices are kept in localStorage, so they survive reloads and apply to every local page,
// and the phones on /phone follow them live (storage events reach the iframes).
(() => {
  const PAPERS = [
    ["as published", null],
    ["full grain", 0], ["three-quarter", 0.25], ["half", 0.5], ["quarter", 0.75], ["faint", 0.88], ["plain white", 1],
  ];
  // [name, text colour, underline colour]; contrast on white in the title
  const LINKS = [
    ["midnight navy (published)", null],
    ["ink + grey line", "currentColor", "#cbcdd2", "17:1"],
    ["ink + blue line", "currentColor", "#2f4a6d", "17:1"],
    ["ink blue", "#2f4a6d", "rgba(47, 74, 109, 0.45)", "9.0:1"],
    ["cornflower", "#2a55a0", "rgba(42, 85, 160, 0.45)", "7.2:1"],
    ["prussian", "#1a4f78", "rgba(26, 79, 120, 0.45)", "8.6:1"],
    ["deep teal", "#1b5a63", "rgba(27, 90, 99, 0.45)", "7.8:1"],
    ["indigo", "#3e3a8c", "rgba(62, 58, 140, 0.45)", "9.6:1"],
    ["bottle green", "#255a38", "rgba(37, 90, 56, 0.45)", "8.1:1"],
    // deep vintage blues: navy and Prussian inks, close to black at a glance
    ["vintage navy", "#24386a", "rgba(36, 56, 106, 0.45)", "11.4:1"],
    ["sailor navy", "#1d3461", "rgba(29, 52, 97, 0.45)", "12.2:1"],
    ["deep prussian", "#0f3352", "rgba(15, 51, 82, 0.45)", "13.0:1"],
    ["midnight navy", "#1b2a4a", "rgba(27, 42, 74, 0.45)", "14.2:1"],
    ["oxford blue", "#002147", "rgba(0, 33, 71, 0.45)", "16.0:1"],
  ];
  const ACCENTS = [
    ["vintage navy (published)", null],
    ["ink blue", "#2f4a6d", "rgba(47, 74, 109, 0.32)", "rgba(120, 150, 190, 0.16)"],
    ["iris violet", "#5a4777", "rgba(90, 71, 119, 0.32)", "rgba(150, 130, 190, 0.16)"],
    ["leaf green", "#46604a", "rgba(70, 96, 74, 0.34)", "rgba(140, 170, 140, 0.18)"],
    ["plain black", "#1a1a1d", "rgba(26, 26, 29, 0.25)", "rgba(0, 0, 0, 0.06)"],
    ["vintage navy", "#24386a", "rgba(36, 56, 106, 0.34)", "rgba(110, 130, 180, 0.16)"],
    ["oxford blue", "#002147", "rgba(0, 33, 71, 0.3)", "rgba(100, 120, 160, 0.16)"],
    ["old rose", "#9a5f55", "rgba(190, 104, 96, 0.42)", "rgba(214, 160, 150, 0.2)"],
  ];
  // Chloris typefaces to try: [name, CSS family, Google Fonts spec]. Loaded from Google Fonts
  // for this preview only; the one chosen gets self-hosted like EB Garamond.
  const TYPES = [
    ["EB Garamond (published)", null],
    ["Cormorant Garamond", "Cormorant Garamond", "Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500"],
    ["IM Fell English (old book)", "IM Fell English", "IM+Fell+English:ital@0;1"],
    ["Libre Caslon", "Libre Caslon Text", "Libre+Caslon+Text:ital,wght@0,400;0,700;1,400"],
    ["Crimson Pro", "Crimson Pro", "Crimson+Pro:ital,wght@0,400;0,600;1,400;1,500"],
    ["Spectral", "Spectral", "Spectral:ital,wght@0,400;0,600;1,400;1,500"],
    ["Newsreader", "Newsreader", "Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400;1,6..72,500"],
    ["Fraunces (soft)", "Fraunces", "Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400;1,9..144,500"],
    ["Courier Prime (typewriter)", "Courier Prime", "Courier+Prime:ital,wght@0,400;0,700;1,400"],
    ["Special Elite (worn typewriter)", "Special Elite", "Special+Elite"],
  ];
  // titles only (the cover name and each piece's title); [name, family, spec, upright?]
  const TITLES = [
    ["same as text", null],
    ["handwritten (Caveat)", "Caveat", "Caveat:wght@500", 1],
    ["pencil (Reenie Beanie)", "Reenie Beanie", "Reenie+Beanie", 1],
    ["old print (IM Fell)", "IM Fell English", "IM+Fell+English:ital@0;1"],
    ["fine italic (Cormorant)", "Cormorant Garamond", "Cormorant+Garamond:ital,wght@1,500"],
    ["typewriter (Special Elite)", "Special Elite", "Special+Elite", 1],
    ["blackletter (Unifraktur)", "UnifrakturMaguntia", "UnifrakturMaguntia", 1],
  ];
  const isChloris = /^\/chloris/.test(location.pathname);
  const isHost = document.documentElement.hasAttribute("data-pv-host");   // the /phone page itself
  const ROWS = [["links", "pv:link2", LINKS], ["accent", "pv:accent2", ACCENTS]];
  if (isChloris || isHost) ROWS.push(["text", "pv:type", TYPES], ["titles", "pv:title", TITLES]);
  const loaded = {};
  function font(spec) {
    if (!spec || loaded[spec]) return; loaded[spec] = 1;
    const l = document.createElement("link"); l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=" + spec + "&display=swap";
    document.head.appendChild(l);
  }
  const get = (k, n) => Math.min(+(localStorage.getItem(k) || 0), n - 1);

  function apply() {
    if (isHost) return;
    const d = document.documentElement, s = d.style;
    const p = null;   // paper is settled (as published); the paper row is gone
    if (p == null || d.classList.contains("tiles")) ["background-color", "background-image", "background-size", "background-blend-mode"].forEach((v) => s.removeProperty(v));
    else {
      s.backgroundColor = "#fff";
      s.backgroundImage = `linear-gradient(rgba(255,255,255,${p}),rgba(255,255,255,${p})), url(/images/paper-neutral-a.webp), url(/images/paper-neutral-b.webp)`;
      s.backgroundSize = "auto, 256px 256px, 200px 200px";
      s.backgroundBlendMode = "normal, multiply, multiply";
    }
    const l = LINKS[get("pv:link2", LINKS.length)];
    if (!l[1]) ["--link", "--link-line"].forEach((v) => s.removeProperty(v));
    else { s.setProperty("--link", l[1]); s.setProperty("--link-line", l[2]); }
    const a = ACCENTS[get("pv:accent2", ACCENTS.length)];
    if (!a[1]) ["--accent", "--margin", "--wash"].forEach((v) => s.removeProperty(v));
    else { s.setProperty("--accent", a[1]); s.setProperty("--margin", a[2]); s.setProperty("--wash", a[3]); }
    if (!isChloris) return;
    const ty = TYPES[get("pv:type", TYPES.length)], ti = TITLES[get("pv:title", TITLES.length)];
    font(ty[2]); font(ti[2]);
    let st = document.getElementById("pv-type");
    if (!st) { st = document.createElement("style"); st.id = "pv-type"; document.head.appendChild(st); }
    const H = ".cover-c h1, .opening h1, .page.opening h1, .cover h1";
    st.textContent =
      (ty[1] ? `body, .pickbar button { font-family: "${ty[1]}", "EB Garamond", serif !important; font-size-adjust: 0.4; }` : "") +
      (ti[1] ? `${H} { font-family: "${ti[1]}", "EB Garamond", serif !important; ${ti[3] ? "font-style: normal !important;" : ""} font-size-adjust: none; }` : "");
  }
  apply();
  addEventListener("storage", (e) => { if (e.key && e.key.startsWith("pv:")) { apply(); mark && mark(); } });

  // the panel: only in a top-level window, and not in screenshots (?still)
  let mark = null;
  if (window !== top || /[?&]still\b/.test(location.search)) return;
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:99;max-width:min(560px,calc(100vw - 28px));" +
    "font:13px/1.4 system-ui,sans-serif;color:#333;background:rgba(255,255,255,.97);border:1px solid #ccc;" +
    "border-radius:10px;box-shadow:0 8px 30px -10px rgba(0,0,0,.35);padding:10px 12px 8px";
  const open = localStorage.getItem("pv:open") !== "0";
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:6px">
      <b style="font-weight:600">Preview (local only)</b>
      <span><a href="#" data-x="reset" style="color:#666;margin-right:10px">reset</a><a href="#" data-x="toggle" style="color:#666">${open ? "hide" : "show"}</a></span></div><div class="pv-rows"></div>`;
  const rows = box.querySelector(".pv-rows");
  rows.style.display = open ? "" : "none";
  for (const [label, key, list] of ROWS) {
    const r = document.createElement("div");
    r.style.cssText = "display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:6px 0";
    r.innerHTML = `<span style="width:52px;color:#777">${label}</span>` + list.map((it, i) => {
      const sw = label === "links" || label === "accent";
      const c = !sw ? null : it[1] && it[1] !== "currentColor" ? it[1] : (label === "links" && it[2]) || null;
      if (!sw && it[2]) font(it[2]);
      const ff = !sw && it[1] ? `font-family:'${it[1]}',serif;font-size:14px;` : "";
      const dot = c ? `<span style="display:inline-block;width:.8em;height:.8em;border-radius:50%;vertical-align:-1px;margin-right:.35em;background:${c}"></span>` : "";
      return `<button data-k="${key}" data-i="${i}" title="${it[3] && label === "links" ? "contrast on white " + it[3] : ""}" style="font:inherit;${ff}cursor:pointer;border:1px solid #ccc;border-radius:6px;padding:3px 8px;background:#f6f6f6;color:#333">${dot}${it[0]}</button>`;
    }).join("");
    rows.appendChild(r);
  }
  mark = () => box.querySelectorAll("button[data-k]").forEach((b) => {
    const on = get(b.dataset.k, 99) === +b.dataset.i;
    b.style.background = on ? "#222" : "#f6f6f6"; b.style.color = on ? "#fff" : "#333"; b.style.borderColor = on ? "#222" : "#ccc";
  });
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]"), x = e.target.closest("[data-x]");
    if (b) { localStorage.setItem(b.dataset.k, b.dataset.i); apply(); mark(); }
    if (x) {
      e.preventDefault();
      if (x.dataset.x === "reset") { ROWS.forEach((r) => localStorage.setItem(r[1], 0)); apply(); mark(); }
      else { const o = rows.style.display === "none"; rows.style.display = o ? "" : "none"; x.textContent = o ? "hide" : "show"; localStorage.setItem("pv:open", o ? "1" : "0"); }
    }
  });
  const add = () => { document.body.appendChild(box); mark(); };
  document.body ? add() : addEventListener("DOMContentLoaded", add);
})();
