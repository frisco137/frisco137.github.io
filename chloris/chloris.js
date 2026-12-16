// Chloris. Three ways to see a piece:
//   /chloris/<piece>/                 reading: one continuous notebook sheet (the public page)
//   /chloris/<piece>/?tiles           a picker: tap passages (or select words) for an Instagram teaser
//   /chloris/<piece>/?tiles#p=...     the teaser as 4:5 tiles: a title tile and the chosen passages
//   a piece's data-tiles="1:borage,8:dog-rose" chooses the flower on a tile (tile number : name in flowers/)
//   (#p=all gives the whole piece as tiles; /chloris/tiles/ is the book-style index, for posts)
// Pressed flowers soak into the paper as they come into view.
(function () {
  "use strict";
  var PW = 340, PH = 425, BODY = 325, LH = 25;
  var doc = document, root = doc.documentElement;
  root.classList.add("js");
  var here = doc.querySelector("script[src$='chloris.js']").getAttribute("src");
  var base = here.replace(/chloris\.js$/, "");          // "" on the index, "../" in a piece
  var FL = base + "flowers/";

  // The pieces, oldest first. Each piece's flower gets a herbarium label at the end of the piece:
  // the name as the V&A gives it ("cf." where the plate shows only the genus for certain), the
  // family, and the piece's date in the old herbarium way (day, month in capital roman numerals, year).
  var PIECES = [
    { slug: "raise-your-myths", short: "raise your myths", n: "i", flower: "opium-poppy",
      sp: "<i>Papaver somniferum</i> L.", fam: "Papaveraceae", cn: "opium poppy", date: "28.VI.2025" },
    { slug: "cracked-kettles", short: "cracked kettles", n: "ii", flower: "german-iris",
      sp: "<i>Iris germanica</i> L.", fam: "Iridaceae", cn: "german iris", date: "25.VIII.2026" },
    { slug: "crickets-have-arthritis", short: "crickets have arthritis", n: "iii", flower: "daffodils",
      sp: "<i>Narcissus</i> cf. <i>pseudonarcissus</i> L.", fam: "Amaryllidaceae", cn: "daffodil", date: "17.X.2026" }
  ];

  // ---------- a reader's things, kept in their own browser and nowhere else ----------
  function load(k) { try { return localStorage.getItem("chloris:" + k); } catch (e) { return null; } }
  function store(k, v) { try { if (v == null) localStorage.removeItem("chloris:" + k); else localStorage.setItem("chloris:" + k, v); } catch (e) {} }
  function pressed() { try { return JSON.parse(load("pressed") || "{}"); } catch (e) { return {}; } }
  var ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  function today() { var d = new Date(); return d.getDate() + "." + ROMAN[d.getMonth()] + "." + d.getFullYear(); }

  // ---------- the seal: the writing arrives encrypted; the key comes in the link, #k=... ----------
  // (tools/seal.mjs makes the sealed pages.) The key is remembered, and carried on links inside
  // the book, so a reader who came in by the link can open every piece.
  var linkKey = (/(?:^#|&)k=([A-Za-z0-9_-]{22})(?=&|$)/.exec(location.hash) || [])[1];
  if (linkKey) store("key", linkKey);
  var KEY = linkKey || load("key");
  function withKey(href) { return KEY ? href + "#k=" + KEY : href; }
  function bytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function unseal() {
    var seal = doc.querySelector("script.seal");
    if (!seal) return Promise.resolve();
    var locked = function () { root.classList.add("locked"); throw "locked"; };
    if (!KEY || !window.crypto || !crypto.subtle) return Promise.resolve().then(locked);
    var all = bytes(seal.textContent.replace(/\s+/g, ""));
    var raw = bytes(KEY.replace(/-/g, "+").replace(/_/g, "/") + "==");
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"])
      .then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12) }, k, all.subarray(12)); })
      .then(function (buf) {
        seal.insertAdjacentHTML("beforebegin", new TextDecoder().decode(buf));
        doc.querySelectorAll("script.seal, .jargon, .locked, article noscript").forEach(function (e) { e.remove(); });
        // the address bar holds the key too, so a link copied from it opens for a friend
        if (!location.hash) history.replaceState(null, "", location.pathname + location.search + "#k=" + KEY);
      }, locked);
  }

  // The ink filter the research page uses on the name: a pressed, uneven edge
  var svg = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="ink" x="-2%" y="-10%" width="104%" height="120%">' +
    '<feGaussianBlur in="SourceGraphic" stdDeviation="0.45" result="b"/>' +
    '<feComponentTransfer in="b" result="g"><feFuncA type="linear" slope="2.6" intercept="-0.6"/></feComponentTransfer>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="4" result="n"/>' +
    '<feDisplacementMap in="g" in2="n" scale="0.8" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.42" numOctaves="2" seed="11" result="s"/>' +
    '<feColorMatrix in="s" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -50 0 0 0 43.5" result="m"/>' +
    '<feComposite in="d" in2="m" operator="in"/></filter></svg>';

  function h(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var MAN = {};                                      // flowers/manifest.json, by file name
  function img(src, w, ht, cls) {
    var i = new Image(); i.src = src; i.alt = ""; i.className = "flower" + (cls ? " " + cls : "");
    var e = MAN[src.split("/").pop()];
    if (e && e.stem_edge && e.stem_edge !== "none") i.classList.add("stem-" + e.stem_edge);   // a cut stem fades into the paper
    i.width = Math.round(w); i.height = Math.round(ht); i.setAttribute("aria-hidden", "true");
    return i;
  }
  function loadSize(src) {
    return new Promise(function (ok) {
      var i = new Image(); i.onload = function () { ok({ src: src, w: i.naturalWidth, h: i.naturalHeight }); };
      i.onerror = function () { ok(null); }; i.src = src;
    });
  }
  // a small, repeatable shuffle so every visit lays the flowers out the same way
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // ---------- zoom: one page width fills a phone; two pages make a spread on a laptop ----------
  // ?tiles&solo=N shows tile N alone, filling the window (tools/export-tiles.mjs shoots each at 1080 x 1350)
  var SOLO = +((/[?&]solo=(\d+)/.exec(location.search) || [])[1] || 0);
  function fit() {
    if (SOLO) { root.style.setProperty("--z", (root.clientWidth / PW).toFixed(5)); doc.body.classList.remove("spread"); return; }
    var vw = root.clientWidth, vh = window.innerHeight, spread = vw >= 900, z;
    if (spread) z = Math.min(1.38, (vw - 120) / (2 * PW), (vh - 40) / PH);
    else z = Math.min(1.45, (vw - 18) / PW);
    z = Math.max(0.6, z);
    root.style.setProperty("--z", z.toFixed(4));
    doc.body.classList.toggle("spread", spread);
    window.__z = z;
  }

  // ---------- pages ----------
  var book, pages = [];
  function page(kind) {
    var p = h("section", "page " + kind);
    book.appendChild(p); pages.push(p);
    return p;
  }
  function sides() {
    // page 1 is a recto; then verso/recto pairs
    pages.forEach(function (p, i) { p.classList.add(i % 2 === 0 ? "recto" : "verso"); });
  }

  // ---------- a piece ----------
  // The flowers chosen by name for a piece's tiles, by tile number: data-tiles="1:borage,8:dog-rose".
  // They live in the page, not in the address, so a tiles link never has to change.
  var CHOSEN = {};
  function buildPiece(art, picks) {
    if (picks) (art.dataset.tiles || "").split(",").forEach(function (x) {
      var m = /^(\d+):([a-z-]+)$/.exec(x.trim()); if (m) CHOSEN[m[1]] = m[2];
    });
    var short = art.dataset.short, no = art.dataset.n, flower = CHOSEN[1] || art.dataset.flower;
    var cuts = (art.dataset.cuts || "").split(",").filter(Boolean);
    var verse = art.classList.contains("verse");
    var R = rnd(no.length * 977 + short.length * 131);

    return Promise.all([loadSize(FL + flower + ".webp")].concat(cuts.map(function (c) { return loadSize(FL + "cut-" + c + ".webp"); })))
      .then(function (sizes) {
        var plate = sizes[0], cutSizes = sizes.slice(1).filter(Boolean);
        opening(art, short, no, plate, !!picks);
        textPages(art, short, verse, cutSizes, R, picks);
        sides();
        after(art, true);
        art.remove();                        // the pages hold the text now (and the footnote ids)
      });
  }

  function runHead(p, right) {
    return;                                // no running head (kept out on purpose)
    var r = h("div", "run");
    r.innerHTML = '<a class="home" href="' + base + '">chloris</a><span class="short">' + right + "</span>";
    r.setAttribute("aria-hidden", "true");
    p.appendChild(r);
  }

  function opening(art, short, no, plate, post) {
    var p = page("opening");
    runHead(p, "&numero;&#8239;" + no);
    var hd = art.querySelector(".opening");
    var t = h("div", "op-title");
    var h1 = hd.querySelector("h1").cloneNode(true);
    var len = h1.textContent.length;
    if (len > 110) h1.className = "long"; else if (len > 45) h1.className = "mid";
    var when = hd.querySelector(".when").cloneNode(true);
    t.appendChild(h1); t.appendChild(when);
    p.appendChild(t);
    if (post) when.remove();                 // no date on the picked tiles
    if (post && len > 110 && plate) {
      // a very long title on a picked tile: its opening words (data-lead) large, the rest smaller
      // under them, and a tall stem the height of the page on the right
      p.classList.add("poster");
      var lead = art.dataset.lead, full = h1.textContent;
      if (lead && full.indexOf(lead) === 0) {
        h1.textContent = "";
        h1.appendChild(h("span", "lead", lead)); h1.appendChild(doc.createTextNode(full.slice(lead.length)));
      }
      var s3 = Math.min((PH - 28 - 22) / plate.h, 150 / plate.w), pp = h("div", "op-plate"), m3 = h("div", "mount");
      t.style.right = Math.round(plate.w * s3 - 6) + "px";      // a little into the picture: its stem leans away from the words
      m3.appendChild(img(plate.src, plate.w * s3, plate.h * s3, "plate"));
      pp.appendChild(m3); p.appendChild(pp);
      return;
    }
    var side = len > 45 && plate;
    if (side) {
      // a long title: the plate stands in a column on the right, rising from the foot of
      // the page; the title sits beside it, under a large numeral
      p.classList.add("side");
      var colW = Math.min(150, Math.max(112, plate.w / plate.h * 300));
      t.style.right = (colW + 6) + "px";
      var bh = PH - 36 - 34, s2 = Math.min(colW / plate.w, bh / plate.h), w2 = plate.w * s2, h2 = plate.h * s2;
      var col = h("div", "op-plate"); col.style.cssText = "left:auto;right:12px;top:auto;bottom:34px;width:" + colW + "px;height:" + bh + "px;align-items:flex-end";
      var m2 = h("div", "mount"); m2.style.transform = "rotate(0.8deg)";
      m2.appendChild(img(plate.src, w2, h2, "plate"));
      col.appendChild(m2); p.appendChild(col);
      return;
    }
    var tH = t.offsetHeight;                 // title block height, measured on the page
    if (plate) {
      var top = 36, bottom = 40 + tH + 30, boxW = PW - 40 - 16, boxH = PH - top - bottom;
      var s = Math.min(boxW / plate.w, boxH / plate.h), w = plate.w * s, ht = plate.h * s;
      var box = h("div", "op-plate"); box.style.height = boxH + "px";
      var m = h("div", "mount"); m.style.transform = "rotate(-1.2deg)";
      m.appendChild(img(plate.src, w, ht, "plate"));
      box.appendChild(m); p.appendChild(box);
    }
  }

  function textPages(art, short, verse, cutSizes, R, picks) {
    var src = art.querySelector(".text");
    var groups = picks, grouped = !!groups;          // grouped: each selection on its own tile(s)
    var blocks = grouped ? [] : Array.prototype.slice.call(src.children);
    var cap = BODY, fillUses = [], lastFill = -1;
    var notes = {};
    art.querySelectorAll(".footnotes .note").forEach(function (n) { notes["#" + n.id] = n; });
    var fnH2 = art.querySelector(".footnotes h2"), fnAside = art.querySelector(".footnotes .fn-aside");
    var headPlaced = false;
    var p, flow, nbox, placed, count = 0, cutIx = 0, firstBlock = true, pending = [];
    var kind = verse ? "verse" : "prose";

    function newPage() {
      if (grouped && flow) fill();
      cap = BODY;
      p = page("text ruled " + kind);
      runHead(p, short);
      var body = h("div", "body"); flow = h("div", "flow " + kind); nbox = h("div", "notes");
      body.appendChild(flow); body.appendChild(nbox); p.appendChild(body);
      placed = {}; count++;
      // footnotes that did not fit under their paragraph go at the foot of the next page
      if (pending.length) { addNotes(pending); pending = []; }
      // a pressed flower on every third text page, in the outer corner
      if (!grouped && cutSizes.length && count % 3 === 2) {
        var c = cutSizes[cutIx++ % cutSizes.length];
        var hh = 88 + Math.round(R() * 22), ww = c.w / c.h * hh;
        if (ww > 92) { ww = 92; hh = c.h / c.w * ww; }
        var o = h("figure", "orn");
        o.appendChild(img(c.src, ww, hh));
        flow.appendChild(o);
      }
    }
    function used() { return flow.offsetHeight + (nbox.childElementCount ? nbox.offsetHeight + 6 : 0); }
    function fits() { return used() <= cap + 0.5; }
    function realBlocks() { return Array.prototype.filter.call(flow.children, function (e) { return !e.classList.contains("orn"); }).length; }
    function refs(node) { return Array.prototype.map.call(node.querySelectorAll("a.fnref"), function (a) { return a.getAttribute("href"); }); }
    function addNotes(list) {
      var added = [];
      list.forEach(function (r) {
        if (placed[r] || !notes[r]) return;
        if (!headPlaced && fnH2) {
          var fh = h("div", "fnhead"); fh.appendChild(fnH2.cloneNode(true));
          if (fnAside) fh.appendChild(fnAside.cloneNode(true));
          nbox.appendChild(fh); added.push(fh); headPlaced = true;
        }
        var n = h("div", "note"); n.id = r.slice(1); n.dataset.ref = r;
        var num = r.replace(/\D/g, "");
        n.innerHTML = '<span class="num">' + num + "</span>" + notes[r].innerHTML;
        nbox.appendChild(n); added.push(n); placed[r] = true;
      });
      return added;
    }
    function dropNotes(added) {
      added.forEach(function (n) {
        n.remove();
        if (n.classList.contains("fnhead")) headPlaced = false; else delete placed[n.dataset.ref];
      });
    }
    // put a block on the page with its footnotes; returns the notes it added, or null if it does not fit
    function tryPut(node) {
      flow.appendChild(node);
      var added = addNotes(refs(node));
      if (node.tagName === "FIGURE") snap(node);
      if (fits()) return added;
      node.remove(); dropNotes(added);
      return null;
    }
    function snap(fig) { fig.style.height = ""; var hgt = fig.offsetHeight; fig.style.height = Math.ceil(hgt / LH) * LH + "px"; }

    // word boundaries inside a block, as (text node, offset) pairs
    function cutPoints(b) {
      var pts = [], tw = doc.createTreeWalker(b, NodeFilter.SHOW_TEXT), t;
      while ((t = tw.nextNode())) {
        var s = t.data;
        for (var i = 1; i < s.length; i++) if (/\s/.test(s[i - 1]) && !/\s/.test(s[i])) pts.push([t, i]);
      }
      return pts;
    }
    function partOf(b, pt, before) {
      var rg = doc.createRange();
      if (before) { rg.setStart(b, 0); rg.setEnd(pt[0], pt[1]); }
      else { rg.setStart(pt[0], pt[1]); rg.setEnd(b, b.childNodes.length); }
      var e = b.cloneNode(false); e.appendChild(rg.cloneContents());
      return e;
    }
    // Put as much of a paragraph or quotation on this page as fits; return the rest
    function splitText(b) {
      var pts = cutPoints(b), lo = 0, hi = pts.length - 1, best = -1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1, part = partOf(b, pts[mid], true), got;
        part.classList.add("split");
        if ((got = tryPut(part))) { part.remove(); dropNotes(got); best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      if (best < 0) return null;
      // a selection split over two tiles breaks after a sentence if one ends late enough on the first
      if (grouped) for (var k = best; k > 0 && k >= Math.floor(best * 0.7); k--) {
        if (/[.!?…]["”’)]*\s*$/.test(partOf(b, pts[k], true).textContent)) { best = k; break; }
      }
      // keep at least two lines over the page too: measure what would run over
      var probe = function (k) { var r = partOf(b, pts[k], false); r.classList.add("cont"); flow.appendChild(r); var hh = r.offsetHeight; r.remove(); return hh; };
      while (best > 0 && probe(best) < 2 * LH) best--;
      var first = partOf(b, pts[best], true); first.classList.add("split");
      // keep at least two lines on each side of the break
      flow.appendChild(first); var got1 = addNotes(refs(first));
      var firstH = first.offsetHeight;
      var rest = partOf(b, pts[best], false); rest.classList.add("cont"); rest.classList.remove("first");
      if (firstH < 2 * LH && realBlocks() > 1) { first.remove(); dropNotes(got1); return null; }
      return rest;
    }
    function splitStanza(b) {
      var lines = Array.prototype.slice.call(b.children), first = b.cloneNode(false), k = 0;
      flow.appendChild(first);
      while (k < lines.length) {
        if (k) first.appendChild(doc.createTextNode("\n"));          // keep the line breaks as text, for copying and screen readers
        first.appendChild(lines[k].cloneNode(true));
        if (!fits()) { first.lastChild.remove(); if (k) first.lastChild.remove(); break; }
        k++;
      }
      if (k === 0 || (k === 1 && lines.length > 2)) { first.remove(); return null; }
      first.classList.add("split");
      if (k >= lines.length) return false;
      var rest = b.cloneNode(false); rest.classList.add("cont");
      lines.slice(k).forEach(function (l, j) { if (j) rest.appendChild(doc.createTextNode("\n")); rest.appendChild(l.cloneNode(true)); });
      return rest;
    }

    function place(b) {
      var c = b.cloneNode(true);
      if (firstBlock && c.tagName === "P" && !c.classList.contains("xs")) c.classList.add("first");
      if (tryPut(c)) { firstBlock = false; return; }
      // the paragraph fits but its footnotes do not: keep the page full and carry the notes over
      var rs0 = refs(c).filter(function (r) { return !placed[r]; });
      if (rs0.length) {
        flow.appendChild(c);
        if (fits()) { pending = pending.concat(rs0); firstBlock = false; return; }
        c.remove();
      }
      var rest = null;
      if (/^(P|BLOCKQUOTE)$/.test(b.tagName)) {
        var bb = b.cloneNode(true); if (firstBlock && bb.tagName === "P" && !bb.classList.contains("xs")) bb.classList.add("first");
        rest = splitText(bb);
      } else if (b.classList.contains("stanza")) rest = splitStanza(b);
      if (rest === false) { firstBlock = false; return; }
      if (rest) { firstBlock = false; newPage(); place(rest); return; }
      if (realBlocks() === 0) {               // nothing fits even on an empty page: let it run over
        flow.appendChild(c); addNotes(refs(c)); firstBlock = false; return;
      }
      newPage(); place(b);
    }

    // the white left on a tile: one of the piece's flowers, as large as the space allows,
    // turning through them so neighbouring tiles differ
    // the flowers for the white: the piece's own cuttings first, then the rest of the album,
    // and none twice until every one has been used
    var pool = null;
    function fillPool() {
      if (pool) return pool;
      // a cutting whose petals run off its picture is left out, or its whole version used instead ("tile" in the manifest)
      var entry = function (f, own) {
        var t = MAN[f].tile, e = MAN[t || f];
        return e && { src: FL + e.file, w: e.w, h: e.h, name: f.replace(/^cut-|\.webp$/g, ""), own: own };
      };
      var have = cutSizes.map(function (c) { return c.src.split("/").pop(); });
      var rest = Object.keys(MAN).filter(function (f) { return MAN[f].kind === "cutting" && have.indexOf(f) < 0; });
      return (pool = have.filter(function (f) { return MAN[f]; }).map(function (f) { return entry(f, true); })
        .concat(rest.map(function (f) { return entry(f, false); })).filter(Boolean)
        // and any other picture a tile asks for by name (the tall ones "lying-" on their side, for a low, wide gap)
        .concat(Object.keys(CHOSEN).filter(function (t) { return t > 1 && !MAN["cut-" + CHOSEN[t] + ".webp"] && MAN[CHOSEN[t] + ".webp"]; })
          .map(function (t) { return entry(CHOSEN[t] + ".webp", false); })));
    }
    function fill() {
      var room = BODY - used(), all = fillPool();
      if (room < 46 || !all.length) return;
      var isCut = function (c, name) { return c.name === name; };
      var want = CHOSEN[pages.length];
      var kept = function (c) { return Object.keys(CHOSEN).some(function (t) { return isCut(c, CHOSEN[t]); }); };   // promised to a tile by name
      if (all.every(function (c, k) { return fillUses[k] || kept(c); })) fillUses = [];    // all used once: start again
      var W = 284 * 0.8, H = Math.min(room - 14, 230), best = null;
      all.forEach(function (c, k) {
        if (want && all.some(function (d) { return isCut(d, want); }) ? !isCut(c, want) : fillUses[k] || k === lastFill || kept(c)) return;
        var sc = Math.min((c.w > c.h * 1.5 && isCut(c, want) ? 262 : W) / c.w, H / c.h), a = c.w * sc * c.h * sc * (c.own ? 1.6 : 1);
        if (Math.max(c.w, c.h) * sc < (isCut(c, want) ? 60 : 100)) return;                     // too small to read as a flower: a speck, not a cutting
        if (!best || a > best.a) best = { k: k, c: c, sc: sc, a: a };
      });
      if (!best) return;
      lastFill = best.k; fillUses[best.k] = 1;
      var f = h("div", "fill"); f.style.height = room + "px";
      var m = h("div", "mount"); // a low gap only ever holds a picture asked for by name: a fixed tilt, so that adding one leaves the other tiles' tilts alone
      m.style.transform = "rotate(" + (room < 90 ? -1 : (R() - 0.5) * 5).toFixed(1) + "deg)";
      m.appendChild(img(best.c.src, best.c.w * best.sc, best.c.h * best.sc));
      f.appendChild(m); flow.appendChild(f);
    }
    // how tall a selection runs on an empty tile
    function measure(g, snug) {
      p.classList.toggle("snug", !!snug);
      var probe = h("div", "flow " + kind);
      g.forEach(function (b) { probe.appendChild(b.cloneNode(true)); });
      flow.parentNode.insertBefore(probe, flow);
      var hh = probe.offsetHeight;
      probe.remove();
      p.classList.remove("snug");
      return hh;
    }

    newPage();
    if (grouped) groups.forEach(function (g, gi) {
      if (gi > 0) newPage();
      g = g.slice();
      // the first paragraph on a tile starts flush (the very first one gets the initial)
      if (g[0].tagName === "P") { if (firstBlock && !g[0].classList.contains("xs")) { g[0].classList.add("first"); if (/^\s*[gpqy]/.test(g[0].textContent)) g[0].classList.add("tail"); } else g[0].classList.add("cont"); }
      var hh = measure(g, false);
      if (hh > BODY) {
        if (measure(g, true) <= BODY) p.classList.add("snug");                 // a touch smaller fits it on one tile
        else cap = Math.min(BODY, Math.ceil(hh / 2 / LH) * LH + LH);           // else split it evenly over two
      }
      g.forEach(function (b) { if (b.nodeType === 1) place(b); });
    });
    else blocks.forEach(function (b) { if (b.nodeType === 1) place(b); });
    if (grouped) {
      if (pending.length) {                  // footnotes still waiting: here if they fit, else a tile of their own
        var left0 = pending; pending = [];
        var got0 = addNotes(left0);
        if (!fits()) { dropNotes(got0); pending = left0; newPage(); }
      }
      fill();
      pages.forEach(function (pg, i) { if (i > 0) { var fo = h("div", "folio", String(i + 1)); fo.setAttribute("aria-hidden", "true"); pg.appendChild(fo); } });
      return;
    }
    // notes still waiting at the very end: on this page if they fit, else a page of their own
    if (pending.length) {
      var left = pending; pending = [];
      var got = addNotes(left);
      if (!fits()) { dropNotes(got); pending = left; newPage(); }
    }

    // a coda: a last pressed flower if the last page has room for one
    var room = BODY - used();
    if (room > 96 && cutSizes.length) {
      var onPage = flow.querySelector(".orn img"), k = cutIx + 1, c = cutSizes[k % cutSizes.length];
      if (onPage && cutSizes.length > 1 && onPage.getAttribute("src") === c.src) c = cutSizes[++k % cutSizes.length];   // not the same flower twice on a page
      var hh = Math.min(room - 34, 150), ww = c.w / c.h * hh;
      if (ww > 200) { ww = 200; hh = c.h / c.w * ww; }
      var coda = h("div", "coda"), m = h("div", "mount");
      m.appendChild(img(c.src, ww, hh));
      coda.appendChild(m); flow.appendChild(coda);
    } else if (room > 40) {
      var f = h("div", "coda"); f.innerHTML = '<span class="fleuron" aria-hidden="true">&#10086;</span>'; flow.appendChild(f);
    }
    // folios
    pages.forEach(function (pg, i) { if (i > 0) { var fo = h("div", "folio", String(i + 1)); fo.setAttribute("aria-hidden", "true"); pg.appendChild(fo); } });
  }

  function after(art, tiles) {
    var i = PIECES.findIndex(function (x) { return x.short === art.dataset.short; });
    var a = h("nav", "after"), q = tiles ? "?tiles" : "";
    var prev = PIECES[i - 1], next = PIECES[i + 1];
    a.innerHTML = '<a href="' + base + (tiles ? "tiles/" : "") + '">&larr; contents</a>' +
      (next ? '<a class="next" href="' + withKey(base + next.slug + "/" + q) + '"><i>' + next.short + "</i> &rarr;</a>"
            : prev ? '<a class="next" href="' + withKey(base + PIECES[0].slug + "/" + q) + '">from the start &rarr;</a>' : "");
    book.parentNode.insertBefore(a, book.nextSibling);
  }

  // ---------- reading: the public page, one continuous sheet ----------
  function cut(name) { return MAN["cut-" + name + ".webp"]; }
  function buildRead(art) {
    var short = art.dataset.short, no = art.dataset.n, flower = art.dataset.flower;
    var cuts = (art.dataset.cuts || "").split(",").filter(Boolean).map(cut).filter(Boolean);
    var verse = art.classList.contains("verse");
    var text = art.querySelector(".text"), hd = art.querySelector(".opening");
    var wide = hd.clientWidth > 480, colW = hd.clientWidth;
    var LHc = parseFloat(getComputedStyle(text).lineHeight) || 29;
    var R = rnd(no.length * 977 + short.length * 131);
    var me = PIECES.filter(function (x) { return x.short === short; })[0];
    // number the written blocks before any flowers go in between them (for the bookmark)
    Array.prototype.forEach.call(text.children, function (b, i) { b.dataset.bi = i; });

    // the opening: the piece's flower, set above the title
    var h1 = hd.querySelector("h1"), len = h1.textContent.length;
    if (len > 110) h1.classList.add("long"); else if (len > 45) h1.classList.add("mid");
    var pl = MAN[flower + ".webp"];
    if (pl) {
      var ht = wide ? 400 : Math.min(330, colW * 1.2), wd = pl.w / pl.h * ht;
      if (wd > colW * 0.82) { wd = colW * 0.82; ht = pl.h / pl.w * wd; }
      var fig = h("div", "op-fig"), m = h("div", "mount");
      m.style.transform = "rotate(-1deg)";
      m.appendChild(img(FL + pl.file, wd, ht, "plate"));
      fig.appendChild(m); hd.insertBefore(fig, h1);
    }
    hd.appendChild(h("div", "rule"));

    // keep everything on the ruled lines
    text.querySelectorAll("figure").forEach(function (f) { f.style.height = Math.ceil(f.offsetHeight / LHc) * LHc + "px"; });

    // a pressed flower every few paragraphs (every few stanzas), at the right
    var blocks = Array.prototype.slice.call(text.children), k = 0;
    if (cuts.length) for (var i = verse ? 2 : 3; i < blocks.length - 1; i += verse ? 3 : 5) {
      if (blocks[i].tagName === "FIGURE") continue;
      var c = cuts[k % cuts.length], maxW = wide ? 128 : 88, hh = (wide ? 128 : 92) + Math.round(R() * 18), ww = c.w / c.h * hh;
      if (ww > maxW) { ww = maxW; hh = c.h / c.w * ww; }
      var o = h("figure", "orn-c");
      o.appendChild(img(FL + c.file, ww, hh));
      text.insertBefore(o, blocks[i]); k++;
    }

    // the end: one more flower, then the footnotes
    var coda = h("div", "coda-c");
    if (cuts.length) {
      var c2 = cuts[k % cuts.length], h2 = wide ? 150 : 120, w2 = c2.w / c2.h * h2;
      if (w2 > 220) { w2 = 220; h2 = c2.h / c2.w * w2; }
      var m2 = h("div", "mount"); m2.appendChild(img(FL + c2.file, w2, h2));
      coda.appendChild(m2);
    } else coda.innerHTML = '<span class="fleuron" aria-hidden="true"></span>';
    text.parentNode.insertBefore(coda, text.nextSibling);
    if (me) { pressOnReach(me, coda); bookmark(me, text); }

    // footnotes: tap a number to unfold the note as a slip of paper under its paragraph;
    // the notes also stay at the end, as written, each with a way back
    art.querySelectorAll(".footnotes .note").forEach(function (n) {
      var p = n.querySelector("p"), a = h("a", "back", "&#8617;"); a.href = "#ref-" + n.id; a.setAttribute("aria-label", "back to the text");
      p.appendChild(doc.createTextNode(" ")); p.appendChild(a);
    });
    text.querySelectorAll("a.fnref").forEach(function (a) {
      var id = a.getAttribute("href").slice(1); a.id = "ref-" + id;
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var open = text.querySelector('.slip[data-for="' + id + '"]');
        if (open) { open.remove(); return; }
        var blk = a.closest(".text > *"), note = doc.getElementById(id), sl = h("aside", "slip");
        sl.dataset.for = id;
        sl.innerHTML = '<span class="num">' + id.replace(/\D/g, "") + "</span>" + note.querySelector("p").innerHTML;
        var bk = sl.querySelector(".back"); if (bk) bk.remove();
        sl.addEventListener("click", function (ev) { if (!ev.target.closest("a")) sl.remove(); });
        blk.parentNode.insertBefore(sl, blk.nextSibling);
      });
    });
    after(art, false);
  }

  // reaching the end of a piece marks it finished, so the ribbon stops offering a place in it
  function pressOnReach(pc, end) {
    if (pressed()[pc.slug] || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      var all = pressed(), d = today(); all[pc.slug] = d; store("pressed", JSON.stringify(all));
      store("mark:" + pc.slug, null);
      var r = doc.querySelector(".ribbon"); if (r) r.classList.add("gone");
    }, { threshold: 0.9 });
    io.observe(end);
  }

  // ---------- the ribbon: where a reader left off, kept in their browser ----------
  function bookmark(pc, text) {
    var K = "mark:" + pc.slug, saved = +load(K) || 0;
    var blocks = Array.prototype.slice.call(text.querySelectorAll(":scope > [data-bi]"));
    var target = saved >= 2 && !pressed()[pc.slug] && blocks[saved];
    var holding = !!target, rib = null;
    if (target) {
      target.classList.add("marked");
      rib = h("button", "ribbon", "<span>where you left off</span>");
      rib.type = "button";
      rib.setAttribute("aria-label", "go to where you left off");
      rib.addEventListener("click", function () {
        holding = false; rib.classList.add("gone");
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      doc.body.appendChild(rib);
      requestAnimationFrame(function () { requestAnimationFrame(function () { rib.classList.add("in"); }); });
      setTimeout(function () { rib.classList.add("quiet"); }, 5000);
    }
    var t = 0;
    window.addEventListener("scroll", function () {
      if (t) return;
      t = setTimeout(function () {
        t = 0;
        if (pressed()[pc.slug]) return;
        var top = null;
        for (var i = 0; i < blocks.length; i++) if (blocks[i].getBoundingClientRect().bottom > 90) { top = blocks[i]; break; }
        if (!top) return;
        var at = +top.dataset.bi;
        if (holding) {                                   // the ribbon is offered: keep it until the reader reaches it
          if (at < saved) return;
          holding = false; if (rib) rib.classList.add("gone");
        }
        if (at >= 2) store(K, at);
      }, 400);
    }, { passive: true });
  }

  // ---------- the reader's herbarium, under the contents ----------
  function herbarium() {
    var toc = doc.querySelector(".toc"); if (!toc) return;
    var got = pressed(), sec = h("section", "herb-c"), n = 0;
    sec.setAttribute("aria-label", "your herbarium");
    sec.innerHTML = '<h2>your herbarium</h2><p class="hint">finish a piece and its flower is pressed here. it is kept in this browser and nowhere else.</p>';
    var row = h("div", "sheets");
    PIECES.slice().reverse().forEach(function (pc) {
      var a = h("a", "sheet " + (got[pc.slug] ? "pressed" : "empty"));
      a.href = withKey(base + pc.slug + "/");
      var im = h("div", "im");
      if (got[pc.slug]) {
        n++;
        var p = MAN[pc.flower + ".webp"], hh = 84, ww = p ? p.w / p.h * hh : 60;
        if (ww > 70) { ww = 70; hh = p ? p.h / p.w * ww : 84; }
        var i = img(FL + "thumb/" + pc.flower + ".webp", ww, hh); i.dataset.still = "1";
        i.style.transform = "rotate(" + (pc.n.length % 2 ? -2.5 : 2) + "deg)";
        im.appendChild(i);
      }
      a.appendChild(im);
      a.appendChild(h("span", "nm", got[pc.slug] ? pc.cn : "not yet pressed"));
      if (got[pc.slug]) a.appendChild(h("span", "dt", got[pc.slug]));
      row.appendChild(a);
    });
    sec.appendChild(row);
    sec.classList.toggle("none", !n);
    toc.parentNode.insertBefore(sec, toc.nextSibling);
  }

  // ---------- the landing page: a few flowers, the title, the contents ----------
  function buildLanding() {
    var gar = doc.querySelector(".garland");
    // items: [cutting or plate name, height, left, top, rotation, (unused)], laid out on a
    // 320-wide box, 150 tall unless data-h says otherwise. ?garland=<json> overrides (for previews):
    // either an items array or {"h": box height, "items": [...]}.
    var k = gar ? gar.clientWidth / 320 : 1;
    var spec = gar && { h: +gar.dataset.h || 150, items: JSON.parse(gar.dataset.items) };
    var gq = /[?&]garland=([^&]+)/.exec(location.search);
    if (gar && gq) { var o = JSON.parse(decodeURIComponent(gq[1])); spec = Array.isArray(o) ? { h: 150, items: o } : { h: o.h || 150, items: o.items }; }
    if (gar) gar.style.height = (spec.h * k).toFixed(1) + "px";
    if (gar) spec.items.forEach(function (it) {
      var c = cut(it[0]) || MAN[it[0] + ".webp"]; if (!c) return;
      var hh = it[1] * k, ww = c.w / c.h * hh, m = h("div", "mount");
      m.style.cssText = "left:" + (it[2] * k).toFixed(1) + "px;top:" + (it[3] * k).toFixed(1) + "px;transform:rotate(" + it[4] + "deg)";
      m.appendChild(img(FL + c.file, ww, hh));
      gar.appendChild(m);
    });
    doc.querySelectorAll(".toc .thumb").forEach(function (t) {
      var c = cut(t.dataset.cut); if (!c) return;
      var hh = 62, ww = c.w / c.h * hh; if (ww > 58) { ww = 58; hh = c.h / c.w * ww; }
      t.appendChild(img(FL + c.file, ww, hh));
    });
    doc.querySelectorAll(".toc a").forEach(function (a) { a.href = withKey(a.getAttribute("href")); });
    // (the reader's herbarium section was removed 2026-12-13; herbarium() is kept but not called)
  }

  // ---------- tiles: choose the passages for a teaser ----------
  function rangeAt(b, s, e) {
    var rg = doc.createRange(), tw = doc.createTreeWalker(b, NodeFilter.SHOW_TEXT), t, n = 0, set = false;
    while ((t = tw.nextNode())) {
      var L = t.data.length;
      if (!set && s <= n + L) { rg.setStart(t, s - n); set = true; }
      if (set && e <= n + L) { rg.setEnd(t, e - n); return rg; }
      n += L;
    }
    rg.setEnd(b, b.childNodes.length); return rg;
  }
  // The spec: selections separated by ";" (each one becomes its own tile, or two if it must),
  // the parts of a selection by ",". A part is a block index, or index:start-end for some of
  // its words, optionally followed by +text, a few literal characters to put in front of it
  // (the author's own, e.g. "...... "). Returns a list of selections, each a list of elements.
  function picksFrom(art, spec) {
    var blocks = Array.prototype.slice.call(art.querySelector(".text").children);
    var endsSentence = function (s) { return /[.!?\u2026]["\u201d\u2019)]*\s*$/.test(s); };
    return spec.split(";").map(function (group) {
      var out = [], prev = null;
      group.split(",").map(function (x) {
        var m = /^(\d+)(?::(\d+)-(\d+))?(?:\+(.*))?$/.exec(x);
        return m && { i: +m[1], s: m[2] != null ? +m[2] : null, e: m[3] != null ? +m[3] : null, lead: m[4] || "" };
      }).filter(Boolean).forEach(function (it) {
        var b = blocks[it.i]; if (!b) return;
        var full = b.textContent, s = it.s == null ? 0 : it.s, e = it.e == null ? full.length : it.e, el;
        if (s === 0 && e >= full.length) el = b.cloneNode(true);
        else {
          el = b.cloneNode(false); el.appendChild(rangeAt(b, s, e).cloneContents());
          var lines = el.querySelectorAll(".l"), head = lines[0] || el, tail = lines[lines.length - 1] || el;
          // mark a cut with "\u2026" only where it falls inside a sentence
          if (s > 0) { el.classList.add("cont", "xs"); if (!endsSentence(full.slice(0, s))) head.insertBefore(doc.createTextNode("\u2026"), head.firstChild); }
          if (e < full.length && !endsSentence(full.slice(s, e))) tail.appendChild(doc.createTextNode("\u2026"));
        }
        if (it.lead) { var hd = el.querySelector(".l") || el; hd.insertBefore(doc.createTextNode(it.lead), hd.firstChild); }
        // a row of dots where a selection skips over text
        if (prev && !(it.i === prev.i && s <= prev.e + 1) && !(it.i === prev.i + 1 && prev.e >= blocks[prev.i].textContent.length && s === 0))
          out.push(h("div", "gap", "&middot; &middot; &middot;"));
        out.push(el); prev = { i: it.i, e: e };
      });
      return out;
    }).filter(function (g) { return g.length; });
  }
  function picker(art) {
    root.classList.add("picking");
    var text = art.querySelector(".text"), blocks = Array.prototype.slice.call(text.children);
    blocks.forEach(function (b, i) { b.dataset.i = i; });
    // each tap on a passage, or each run of selected words (across paragraphs too), is one
    // selection, and each selection becomes its own tile (two if it must)
    var groups = [];                                          // { at: [block, offset], parts: ["i" | "i:s-e"], blocks: [i] }
    var bar = h("div", "pickbar",
      '<span class="msg"></span><span class="btns"><button type="button" class="add">add selected words</button>' +
      '<button type="button" class="all">whole piece</button><button type="button" class="go">make tiles &rarr;</button></span>');
    doc.body.appendChild(bar);
    var msg = bar.querySelector(".msg"), go = bar.querySelector(".go");
    function marks() {
      blocks.forEach(function (b) { b.classList.remove("picked", "part"); });
      groups.forEach(function (g) { g.parts.forEach(function (pt) { blocks[parseInt(pt, 10)].classList.add(/:/.test(pt) ? "part" : "picked"); }); });
    }
    function upd(note) {
      var n = groups.length;
      msg.textContent = note || (n ? "title + " + n + (n > 1 ? " tiles (or more, if one runs long)" : " tile") : "tap passages, or select words and add them; each is one tile");
      go.disabled = !n;
    }
    text.addEventListener("click", function (e) {
      if (String(getSelection())) return;                     // selecting words, not tapping
      var b = e.target.closest(".text > *"); if (!b) return;
      e.preventDefault();
      var i = +b.dataset.i, had = groups.filter(function (g) { return g.blocks.indexOf(i) >= 0; });
      if (had.length) groups = groups.filter(function (g) { return had.indexOf(g) < 0; });   // tapping a chosen passage lets it go
      else groups.push({ at: [i, 0], parts: [String(i)], blocks: [i] });
      marks(); upd();
    });
    bar.querySelector(".add").addEventListener("click", function () {
      var s = getSelection(); if (!s.rangeCount || s.isCollapsed) return upd("select some words first");
      var r = s.getRangeAt(0), el = function (n) { return (n.nodeType === 1 ? n : n.parentNode).closest(".text > *"); };
      var b1 = el(r.startContainer), b2 = el(r.endContainer);
      if (!b1 || !b2) return upd("select words inside the piece");
      var off = function (b, node, o) { var q = doc.createRange(); q.setStart(b, 0); q.setEnd(node, o); return q.toString().length; };
      var i1 = +b1.dataset.i, i2 = +b2.dataset.i, s1 = off(b1, r.startContainer, r.startOffset), e2 = off(b2, r.endContainer, r.endOffset);
      var part = function (i, s, e) { var L = blocks[i].textContent.length; return s <= 0 && e >= L ? String(i) : i + ":" + s + "-" + e; };
      var parts = [], bl = [];
      for (var i = i1; i <= i2; i++) {
        parts.push(part(i, i === i1 ? s1 : 0, i === i2 ? e2 : blocks[i].textContent.length)); bl.push(i);
      }
      groups.push({ at: [i1, s1], parts: parts, blocks: bl });
      s.removeAllRanges(); marks(); upd();
    });
    function open(spec) { location.hash = "p=" + spec; }        // the hashchange reloads into tiles
    bar.querySelector(".all").addEventListener("click", function () { open("all"); });
    go.addEventListener("click", function () {
      var gs = groups.slice().sort(function (a, b) { return a.at[0] - b.at[0] || a.at[1] - b.at[1]; });
      open(gs.map(function (g) { return g.parts.join(","); }).join(";"));
    });
    upd();
  }
  function tilesBar() {
    var t = h("div", "tilesbar",
      '<a href="' + location.pathname + '?tiles">&larr; choose passages</a><span>screenshot each page, then crop to its edges</span>');
    book.parentNode.insertBefore(t, book);
  }

  // ---------- the index: endpapers, herbarium, contents thumbnails, cover ----------
  function buildIndex() {
    return fetch(FL + "manifest.json").then(function (r) { return r.json(); }).then(function (m) {
      var cuts = m.filter(function (x) { return x.kind === "cutting"; });
      var plates = m.filter(function (x) { return x.kind === "plate"; });
      var src = function (x) { return FL + x.file; };
      var find = function (word) { return cuts.filter(function (x) { return x.file.indexOf(word) >= 0; })[0]; };

      // endpapers: a printed pattern of pressed flowers, in rows that step like a brick bond
      doc.querySelectorAll(".endpaper .pattern").forEach(function (pat) {
        var R = rnd(+pat.dataset.seed || 1), cols = 4, rows = 6, cw = PW / cols, rh = PH / rows, i = 0;
        var order = cuts.slice().sort(function () { return R() - 0.5; });
        for (var y = -1; y <= rows; y++) for (var x = -1; x <= cols; x++) {
          var c = order[i++ % order.length], hh = 44 + R() * 10, ww = c.w / c.h * hh;
          if (ww > 54) { ww = 54; hh = c.h / c.w * ww; }
          var im = img(src(c), ww, hh); im.dataset.still = "1";
          var cx = (x + 0.5 + (y % 2 ? 0.5 : 0)) * cw, cy = (y + 0.5) * rh;
          im.style.cssText = "left:" + (cx - ww / 2).toFixed(1) + "px;top:" + (cy - hh / 2).toFixed(1) + "px;transform:rotate(" + (R() * 70 - 35).toFixed(1) + "deg)" + (R() < 0.5 ? " scaleX(-1)" : "");
          pat.appendChild(im);
        }
      });

      // herbarium: every plate in the book, with its name
      var herb = plates.filter(function (p) { return p.file !== "scabious.webp"; });
      doc.querySelectorAll(".herbarium .grid").forEach(function (grid) { herb.slice(+grid.dataset.from, +grid.dataset.to).forEach(function (p) {
        var f = h("figure"), box = h("div", "im"), hh = 70, ww = p.w / p.h * hh;
        if (ww > 64) { ww = 64; hh = p.h / p.w * ww; }
        var im = img(FL + "thumb/" + p.file, ww, hh); im.dataset.still = "1";
        box.appendChild(im); f.appendChild(box);
        f.appendChild(h("figcaption", null, p.common_name.replace(/ and .*| \(.*/, "").toLowerCase()));
        grid.appendChild(f);
      }); });

      // contents: each piece's flower beside it
      doc.querySelectorAll(".contents .thumb").forEach(function (t) {
        var c = find(t.dataset.cut); if (!c) return;
        var hh = 50, ww = c.w / c.h * hh; if (ww > 46) { ww = 46; hh = c.h / c.w * ww; }
        t.appendChild(img(src(c), ww, hh));
      });

      // cover: a loose spray of pressed flowers around the title
      var spray = doc.querySelector(".cover .spray");
      if (spray) (spray.dataset.items ? JSON.parse(spray.dataset.items) : []).forEach(function (it, k) {
        var c = find(it[0]); if (!c) return;
        var hh = it[3], ww = c.w / c.h * hh;
        var mt = h("div", "mount"); mt.style.cssText = "position:absolute;left:" + it[1] + "px;top:" + it[2] + "px;transform:rotate(" + it[4] + "deg)";
        mt.appendChild(img(src(c), ww, hh));
        spray.appendChild(mt);
      });
    });
  }

  // ---------- water through paper ----------
  // Lay each flower's paint down in order of arrival time (flowers/*-grow.png),
  // with a soft, briefly darker wet front. If anything fails, show it at once.
  var still = !window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window) ||
              /[?&]still\b/.test(location.search);           // ?still: no growth (for screenshots and tests)
  function growAll() {
    var all = doc.querySelectorAll("img.flower");
    if (still) return;
    root.classList.add("grow");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); grow(e.target); } });
    }, { rootMargin: "0px 0px -12% 0px" });
    all.forEach(function (im) { if (!im.dataset.still) { im.classList.add("wet"); io.observe(im); } });
  }
  function grow(im) {
    var done = function () { im.classList.remove("wet"); };
    var map = new Image(); map.src = im.getAttribute("src").replace(/\.webp$/, "-grow.png");
    var ready = function (x) { return new Promise(function (ok, no) {
      if (x.complete && x.naturalWidth) return ok();
      x.addEventListener("load", ok, { once: true }); x.addEventListener("error", no, { once: true });
    }); };
    Promise.all([ready(im), ready(map)]).then(function () {
      var w = im.width, ht = im.height, r = Math.min(2.5, (window.__z || 1) * (window.devicePixelRatio || 1));
      var W = Math.max(1, Math.round(w * r)), H = Math.max(1, Math.round(ht * r));
      var par = im.parentNode; if (getComputedStyle(par).position === "static") par.style.position = "relative";
      var cv = doc.createElement("canvas"); cv.width = W; cv.height = H; cv.className = im.className.replace(/\bwet\b/, "");
      cv.style.cssText = "position:absolute;left:" + im.offsetLeft + "px;top:" + im.offsetTop + "px;width:" + w + "px;height:" + ht + "px";
      var x = cv.getContext("2d", { willReadFrequently: true });
      x.drawImage(im, 0, 0, W, H); var P = x.getImageData(0, 0, W, H).data;
      x.drawImage(map, 0, 0, W, H); var M = x.getImageData(0, 0, W, H).data;
      var idx = [], arr = [], lo = 1, hi = 0;
      for (var i = 0, n = W * H; i < n; i++) {
        var o = i * 4;
        if (Math.min(P[o], P[o + 1], P[o + 2]) < 251) { var v = M[o] / 254; idx.push(o); arr.push(v); if (v < lo) lo = v; if (v > hi) hi = v; }
      }
      for (var k = 0, s = hi > lo ? 1 / (hi - lo) : 1; k < arr.length; k++) arr[k] = (arr[k] - lo) * s + (Math.random() - 0.5) * 0.025;
      var out = x.createImageData(W, H), D = out.data; D.fill(255); x.putImageData(out, 0, 0);
      par.appendChild(cv);
      var dur = Math.min(3000, 1300 + ht * 6), BAND = 0.08, t0 = performance.now();
      (function frame() {
        var t = Math.max(0, Math.min(1, (performance.now() - t0) / dur));
        var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, T = e * (1 + BAND);
        for (var k = 0; k < idx.length; k++) {
          var o = idx[k], a = (T - arr[k]) / BAND;
          if (a <= 0) continue;
          if (a >= 1) { D[o] = P[o]; D[o + 1] = P[o + 1]; D[o + 2] = P[o + 2]; continue; }
          var wet = 1 - 0.16 * Math.sin(Math.PI * a);
          D[o] = (255 - a * (255 - P[o])) * wet; D[o + 1] = (255 - a * (255 - P[o + 1])) * wet; D[o + 2] = (255 - a * (255 - P[o + 2])) * wet;
        }
        x.putImageData(out, 0, 0);
        if (t < 1) requestAnimationFrame(frame); else { done(); cv.remove(); }
      })();
    }).catch(done);
  }

  // ---------- go ----------
  function start() {
    doc.body.insertAdjacentHTML("afterbegin", svg);
    book = doc.querySelector(".book");
    var art = book.querySelector("article.piece"), job = Promise.resolve();
    var paged = function () { book.classList.add("paged"); };
    var wantTiles = /[?&]tiles\b/.test(location.search);
    var spec = (/[#&]p=([^&]+)/.exec(location.hash) || [])[1];
    var tiles = function () { root.classList.add("tiles"); fit(); window.addEventListener("resize", fit); };
    if (!art && root.classList.contains("tiles")) {          // the book-style index, for posts
      tiles(); pages = Array.prototype.slice.call(book.querySelectorAll(".page")); sides();
      job = buildIndex().then(paged);
    } else if (art && wantTiles && spec) {                    // a teaser, as tiles
      tiles(); if (SOLO) root.classList.add("solo"); else tilesBar();
      job = buildPiece(art, spec === "all" ? null : picksFrom(art, decodeURIComponent(spec))).then(paged).then(function () {
        doc.documentElement.dataset.pages = pages.length;
        if (SOLO) { pages.forEach(function (pg, i) { pg.classList.toggle("shown", i === SOLO - 1); }); root.classList.add("soloed"); }
      });
    } else if (art && wantTiles) {                            // choosing the passages
      picker(art); return;
    } else if (art) buildRead(art);                           // reading
    else if (doc.body.classList.contains("landing")) buildLanding();
    job.then(growAll, paged);
  }
  window.addEventListener("hashchange", function () { if (/[?&]tiles\b/.test(location.search)) location.reload(); });
  var fonts = doc.fonts && doc.fonts.load
    ? Promise.all([doc.fonts.load('16px "Fraunces"'), doc.fonts.load('italic 16px "Fraunces"'), doc.fonts.load('600 16px "Fraunces"'), doc.fonts.load('italic 16px "IM Fell English"')])
    : Promise.resolve();
  var man = fetch(FL + "manifest.json").then(function (r) { return r.json(); })
    .then(function (m) { m.forEach(function (e) { MAN[e.file] = e; }); }, function () {});
  // a sealed page is opened first; without the key it stays shut and shows how to get in
  var go = function () {
    Promise.all([fonts, man]).catch(function () {}).then(unseal)
      .then(start, function (e) { if (e !== "locked") start(); else doc.body.insertAdjacentHTML("afterbegin", svg); });
  };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", go); else go();
})();
