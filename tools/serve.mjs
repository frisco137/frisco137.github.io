// Local preview with live reload. No dependencies.
//   node tools/serve.mjs        then open http://localhost:4000
// Saving any file in the site reloads the open browser tab.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 4000);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".pdf": "application/pdf",
  ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8",
};
const reloadScript =
  '<script>new EventSource("/__reload").onmessage=()=>location.reload()</script>' +
  // Preview-only plate switcher (never part of the published page).
  // Click a name at the bottom right, or press 1-7. The choice survives reloads.
  `<script>(() => {
  const plates = [
    ["lavender", "images/plate-lavender.webp", "Lavender"],
    ["larkspur", "images/alternates/plate-larkspur.webp", "Larkspur"],
    ["love-in-a-mist", "images/alternates/plate-love-in-a-mist.webp", "Love-in-a-mist"],
    ["scabious", "images/alternates/plate-scabious.webp", "Field scabious"],
    ["cornflower", "images/alternates/plate-cornflower.webp", "Cornflower"],
  ];
  // the two procession variants: indices into plates, top to bottom
  const sets = [[0, 2, 1, 3], [0, 2, 4, 3]];
  const names = [...plates.map(p => p[0]), "all four (larkspur)", "all four (cornflower)"];
  const plate = document.querySelector(".plate");
  const single = plate.innerHTML, plateStyle = plate.getAttribute("style") || "";
  const credit = document.querySelector(".credit");
  const creditHTML = credit ? credit.innerHTML : "";
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;right:1rem;bottom:1rem;z-index:9;font:13px/1.6 system-ui,sans-serif;" +
    "background:rgba(255,255,255,.85);border:1px solid #cdc3b2;border-radius:6px;padding:.35rem .6rem;color:#5a5248";
  const sprig = (src) => document.querySelectorAll(".sprig").forEach(im => { im.removeAttribute("width"); im.removeAttribute("height"); im.src = src; });
  const set = (i) => {
    plate.innerHTML = single; plate.setAttribute("style", plateStyle); delete plate.dataset.all; document.querySelector("main").style.alignSelf = "";
    if (credit) credit.innerHTML = creditHTML;
    if (i < plates.length) {
      const [, src, title] = plates[i];
      plate.querySelectorAll("img").forEach(im => { im.removeAttribute("width"); im.removeAttribute("height"); im.src = src; });
      sprig(src);
      const c = document.querySelector(".credit i"); if (c) c.textContent = title;
    } else {
      // all four: spaced down the margin, scrolling with the text like plates in a book
      const order = sets[i - plates.length], nudge = ["0%", "14%", "-10%", "6%"];
      const main = document.querySelector("main");
      plate.style.cssText += ";position:static;align-self:start;flex-direction:column;align-items:center;" +
        "justify-content:space-between;padding:7rem 0 3rem;gap:3.5rem;overflow:hidden;height:0";
      plate.innerHTML = order.map((k, j) => '<div style="flex:' + (j === 0 ? 1.25 : 1) + ' 1 0;min-height:0;width:100%;display:flex;justify-content:center;transform:translateX(' + nudge[j] + ')">' +
        '<img alt="" src="' + plates[k][1] + '" style="height:100%;width:auto;max-width:' + (j === 0 ? 100 : 80) + '%;object-fit:contain"></div>').join("");
      const fit = () => { if (plate.dataset.all) { main.style.alignSelf = "start"; plate.style.height = main.offsetHeight + "px"; } };
      plate.dataset.all = 1; fit();
      addEventListener("load", fit); addEventListener("resize", fit); if (document.fonts) document.fonts.ready.then(fit);
      sprig(plates[0][1]);
      if (credit) credit.innerHTML = order.map(k => "<i>" + plates[k][2] + "</i>").slice(0, -1).join(", ") + " and <i>" + plates[order[3]][2] + "</i>, watercolours by Jacques Le Moyne de Morgues, c.&nbsp;1575. V&amp;A, London.";
    }
    localStorage.setItem("plate", i);
    bar.querySelectorAll("a").forEach((a, j) => { a.style.fontWeight = j === i ? "600" : "400"; a.style.color = j === i ? "#2b2620" : "#857b6e"; });
  };
  bar.innerHTML = "preview plate: " + names.map((n, i) => '<a href="#" data-i="' + i + '" style="text-decoration:none">' + (i + 1) + " " + n + "</a>").join(" &middot; ");
  bar.addEventListener("click", (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null) { e.preventDefault(); set(+i); } });
  addEventListener("keydown", (e) => { const n = +e.key; if (n >= 1 && n <= names.length) set(n - 1); });
  document.body.appendChild(bar);
  const q = new URLSearchParams(location.search);
  set(Math.min(q.has("plate") ? +q.get("plate") - 1 : +(localStorage.getItem("plate") || 0), names.length - 1));
  if (q.has("y")) setTimeout(() => scrollTo(0, +q.get("y")), 600);
})();</script>`;
const clients = new Set();

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/__reload") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    res.write(": connected\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  let file = path.join(root, url);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }).end("404 " + url); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(ext === ".html" ? data.toString().replace("</body>", reloadScript + "</body>") : data);
  });
}).listen(port, "127.0.0.1", () => console.log(`preview: http://localhost:${port}  (Ctrl+C to stop)`));

let timer;
fs.watch(root, { recursive: true }, (_, name) => {
  if (!name || name.startsWith(".git")) return;
  clearTimeout(timer);
  timer = setTimeout(() => { for (const c of clients) c.write("data: reload\n\n"); }, 80);
});
