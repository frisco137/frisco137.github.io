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
    ["§book serifs"],
    ["Crimson Pro", "Crimson Pro", "Crimson+Pro:ital,wght@0,400;0,600;1,400;1,500"],
    ["Crimson Text", "Crimson Text", "Crimson+Text:ital,wght@0,400;0,600;1,400"],
    ["Cardo", "Cardo", "Cardo:ital,wght@0,400;0,700;1,400"],
    ["Alegreya", "Alegreya", "Alegreya:ital,wght@0,400;0,600;1,400;1,500"],
    ["Spectral", "Spectral", "Spectral:ital,wght@0,400;0,600;1,400;1,500"],
    ["Source Serif", "Source Serif 4", "Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400;1,8..60,500"],
    ["Literata", "Literata", "Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400;1,7..72,500"],
    ["Petrona", "Petrona", "Petrona:ital,wght@0,400;0,600;1,400;1,500"],
    ["Newsreader", "Newsreader", "Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400;1,6..72,500"],
    ["Fraunces", "Fraunces", "Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400;1,9..144,500"],
    ["Besley", "Besley", "Besley:ital,wght@0,400;0,600;1,400;1,500"],
    ["Young Serif", "Young Serif", "Young+Serif"],
    ["§handwritten"],
    ["Caveat", "Caveat", "Caveat:wght@400;500", 1],
    ["Kalam", "Kalam", "Kalam", 1],
    ["Patrick Hand", "Patrick Hand", "Patrick+Hand", 1],
    ["Shadows Into Light", "Shadows Into Light", "Shadows+Into+Light", 1],
    ["§pencil"],
    ["Reenie Beanie", "Reenie Beanie", "Reenie+Beanie", 1],
    ["Nothing You Could Do", "Nothing You Could Do", "Nothing+You+Could+Do", 1],
    ["Waiting for the Sunrise", "Waiting for the Sunrise", "Waiting+for+the+Sunrise", 1],
    ["§old print"],
    ["IM Fell English", "IM Fell English", "IM+Fell+English:ital@0;1"],
    ["IM Fell DW Pica", "IM Fell DW Pica", "IM+Fell+DW+Pica:ital@0;1"],
    ["Sorts Mill Goudy", "Sorts Mill Goudy", "Sorts+Mill+Goudy:ital@0;1"],
    ["Goudy Bookletter", "Goudy Bookletter 1911", "Goudy+Bookletter+1911", 1],
    ["Old Standard", "Old Standard TT", "Old+Standard+TT:ital,wght@0,400;0,700;1,400"],
  ];
  // titles only (the cover name and each piece's title); [name, family, spec, always upright?]
  const TITLES = [
    ["same as text", null],
    ["§handwritten"],
    ["Caveat", "Caveat", "Caveat:wght@500", 1],
    ["Kalam", "Kalam", "Kalam", 1],
    ["Patrick Hand", "Patrick Hand", "Patrick+Hand", 1],
    ["Shadows Into Light", "Shadows Into Light", "Shadows+Into+Light", 1],
    ["Nanum Pen", "Nanum Pen Script", "Nanum+Pen+Script", 1],
    ["§pencil"],
    ["Reenie Beanie", "Reenie Beanie", "Reenie+Beanie", 1],
    ["Waiting for the Sunrise", "Waiting for the Sunrise", "Waiting+for+the+Sunrise", 1],
    ["Nothing You Could Do", "Nothing You Could Do", "Nothing+You+Could+Do", 1],
    ["Cedarville Cursive", "Cedarville Cursive", "Cedarville+Cursive", 1],
    ["La Belle Aurore", "La Belle Aurore", "La+Belle+Aurore", 1],
    ["Homemade Apple", "Homemade Apple", "Homemade+Apple", 1],
    ["§old print"],
    ["IM Fell English", "IM Fell English", "IM+Fell+English:ital@0;1"],
    ["IM Fell DW Pica", "IM Fell DW Pica", "IM+Fell+DW+Pica:ital@0;1"],
    ["IM Fell Double Pica", "IM Fell Double Pica", "IM+Fell+Double+Pica:ital@0;1"],
    ["IM Fell French Canon", "IM Fell French Canon", "IM+Fell+French+Canon:ital@0;1"],
    ["Sorts Mill Goudy", "Sorts Mill Goudy", "Sorts+Mill+Goudy:ital@0;1"],
    ["Goudy Bookletter", "Goudy Bookletter 1911", "Goudy+Bookletter+1911", 1],
    ["Old Standard", "Old Standard TT", "Old+Standard+TT:ital,wght@0,400;0,700;1,400"],
  ];
  // italics: the cover name, titles, bio, numerals, drop capital and captions, upright or not.
  // (Italics inside the writing itself are never touched.)
  // the essays and poems themselves (and their footnotes), separately from everything else
  const ESSAYS = [
    ["same as text", null],
    ["EB Garamond", "EB Garamond"],
    ["Fraunces", "Fraunces", "Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400;1,9..144,500"],
    ["Literata", "Literata", "Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400;1,7..72,500"],
    ["Newsreader", "Newsreader", "Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400;1,6..72,500"],
    ["Source Serif", "Source Serif 4", "Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400;1,8..60,500"],
    ["Crimson Pro", "Crimson Pro", "Crimson+Pro:ital,wght@0,400;0,600;1,400;1,500"],
    ["Spectral", "Spectral", "Spectral:ital,wght@0,400;0,600;1,400;1,500"],
    ["Alegreya", "Alegreya", "Alegreya:ital,wght@0,400;0,600;1,400;1,500"],
    ["IM Fell English", "IM Fell English", "IM+Fell+English:ital@0;1"],
  ];
  const SLANTS = [["italic (published)", null], ["upright", 1]];
  const isChloris = /^\/chloris/.test(location.pathname);
  const isHost = document.documentElement.hasAttribute("data-pv-host");   // the /phone page itself
  const ROWS = [["links", "pv:link2", LINKS], ["accent", "pv:accent2", ACCENTS]];
  // type is settled (Fraunces text, IM Fell English italic titles), so these rows stay off;
  // flip FONT_ROWS to bring them back for another round
  const FONT_ROWS = false;
  if (FONT_ROWS && (isChloris || isHost)) ROWS.push(["text", "pv:type3", TYPES], ["titles", "pv:title3", TITLES], ["essay body", "pv:essay", ESSAYS], ["italics", "pv:slant", SLANTS]);

  // before/after switches for the "printed book" pass (2026-12-15): index 0 is the new look,
  // "before" restores the old rule. Items: [name, null, null, null, css]
  const OLD_DROP = "html:not(.tiles) .prose .text > p:first-child::first-letter { font-family: \"Fraunces\", Georgia, serif !important; font-style: italic !important; font-weight: 500 !important; font-size: calc(var(--lh) * 2.05) !important; line-height: calc(var(--lh) * 1.62) !important; padding: 5px 7px 0 0 !important; margin-left: -2px !important; color: var(--accent) !important; }";
  const FEATS = [
    ["contents", "pv:f-toc", [["IM Fell titles (new)"], ["bold (before)", null, null, null,
      ".toc .t { font-family: \"Fraunces\", Georgia, serif !important; font-style: normal !important; font-weight: 600 !important; font-size: 1.02em !important; line-height: 1.32 !important; letter-spacing: 0.003em !important; -webkit-text-stroke: 0 !important; }"]]],
    ["dates", "pv:f-date", [["plain (new)"], ["spaced caps (before)", null, null, null,
      ".toc .d { margin-top: 5px !important; font-size: 0.7em !important; font-variant-caps: all-small-caps !important; letter-spacing: 0.14em !important; } .piece .opening .when { font-size: 13px !important; font-variant-caps: all-small-caps !important; letter-spacing: 0.12em !important; }"]]],
    ["bio", "pv:f-bio", [["upright, ink (new)"], ["grey italic (before)", null, null, null,
      ".landing .cover-c .motto { font-style: italic !important; color: var(--soft) !important; }"]]],
    ["first letter", "pv:f-drop", [["IM Fell, ink (new)"], ["none", null, null, null,
      "html:not(.tiles) .prose .text > p:first-child::first-letter { float: none !important; font: inherit !important; padding: 0 !important; margin: 0 !important; color: inherit !important; }"],
      ["navy italic (before)", null, null, null, OLD_DROP]]],
  ];
  if (isChloris || isHost) ROWS.push(...FEATS);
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
    if (isChloris) {
      let fs_ = document.getElementById("pv-feat");
      if (!fs_) { fs_ = document.createElement("style"); fs_.id = "pv-feat"; document.head.appendChild(fs_); }
      fs_.textContent = FEATS.map(([, k, list]) => list[get(k, list.length)][4] || "").join("\n");
    }
    if (!isChloris || !FONT_ROWS) return;
    const ty = TYPES[get("pv:type3", TYPES.length)], ti = TITLES[get("pv:title3", TITLES.length)], up = SLANTS[get("pv:slant", SLANTS.length)][1], es = ESSAYS[get("pv:essay", ESSAYS.length)];
    font(es[2]);
    font(ty[2]); font(ti[2]);
    let st = document.getElementById("pv-type");
    if (!st) { st = document.createElement("style"); st.id = "pv-type"; document.head.appendChild(st); }
    const H = ".cover-c h1, .opening h1, .page.opening h1, .cover h1";
    st.textContent =
      (ty[1] ? `body, .pickbar button { font-family: "${ty[1]}", "EB Garamond", serif !important; font-size-adjust: 0.4; }` : "") +
      (ti[1] ? `${H} { font-family: "${ti[1]}", "EB Garamond", serif !important; ${ti[3] ? "font-style: normal !important;" : ""} font-size-adjust: 0.4; }` : "") +
      (es[1] ? `.piece .text, .footnotes, .slip, .page .flow, .page .notes { font-family: "${es[1]}", "EB Garamond", serif !important; font-size-adjust: ${es[1] === "EB Garamond" ? "none" : "0.4"}; }` : "") +
      (up ? `${H}, .motto, .colophon, .toc .no, .when .no, .contents li .no, .numeral, .runc .short, .page .run .short, .slot figcaption, .nopic figcaption, .fn-aside, .fnhead p, .endpaper .label b, .flow.prose p.first::first-letter, .prose .text > p:first-child::first-letter { font-style: normal !important; }` : "");
  }
  apply();
  addEventListener("storage", (e) => { if (e.key && e.key.startsWith("pv:")) { apply(); mark && mark(); } });

  // the panel: only in a top-level window, and not in screenshots (?still)
  let mark = null;
  if (window !== top || /[?&]still\b/.test(location.search) || /\/tools\/garlands/.test(location.pathname)) return;
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:99;max-width:min(600px,calc(100vw - 28px));max-height:75vh;overflow:auto;" +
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
    r.innerHTML = `<span style="width:72px;color:#777;line-height:1.1">${label}</span>` + list.map((it, i) => {
      if (it[0][0] === "§") return `<span style="flex-basis:100%;height:0"></span><span style="color:#999;font-size:11px;letter-spacing:.06em;text-transform:uppercase;margin:4px 4px 0 56px">${it[0].slice(1)}</span>`;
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
