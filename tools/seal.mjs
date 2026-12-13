// Seal the Chloris pieces: the writing goes out encrypted, so crawlers that read raw HTML
// (Common Crawl's CCBot does not run JavaScript) get the title and the jargon, never the text.
//
//   node tools/seal.mjs            reads  chloris-src/<piece>/index.html   (plain text; kept out of git)
//                                  writes chloris/<piece>/index.html       (sealed; this is what is published)
//
// chloris-src/.key holds the key (16 random bytes, base64url). The reader's browser gets it from the
// link: https://frisco137.github.io/chloris/#k=<key>, remembers it, and opens every piece with it.
// chloris-src/<piece>/jargon.html (optional) is set, in plain HTML, where the text would be: it is
// what a crawler takes away. Readers never see it (chloris.css hides .jargon; chloris.js removes it).
//
// AES-GCM, 128-bit key. The IV is derived from the text (HMAC), so an unchanged piece seals to the
// same bytes and does not churn the git history.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "chloris-src"), OUT = path.join(root, "chloris");
const key = Buffer.from(fs.readFileSync(path.join(SRC, ".key"), "utf8").trim(), "base64url");
if (key.length !== 16) throw new Error("chloris-src/.key must be 16 bytes, base64url");

function seal(text) {
  const pt = Buffer.from(text, "utf8");
  const iv = crypto.createHmac("sha256", key).update(pt).digest().subarray(0, 12);
  const c = crypto.createCipheriv("aes-128-gcm", key, iv);
  const ct = Buffer.concat([c.update(pt), c.final(), c.getAuthTag()]);
  return Buffer.concat([iv, ct]).toString("base64");
}
function open(b64) {
  const all = Buffer.from(b64, "base64"), iv = all.subarray(0, 12), tag = all.subarray(all.length - 16);
  const d = crypto.createDecipheriv("aes-128-gcm", key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(all.subarray(12, all.length - 16)), d.final()]).toString("utf8");
}
const wrap = (s) => s.match(/.{1,100}/g).join("\n");

let n = 0;
for (const slug of fs.readdirSync(SRC)) {
  const src = path.join(SRC, slug, "index.html");
  if (!fs.existsSync(src)) continue;
  const html = fs.readFileSync(src, "utf8");
  const a = html.indexOf("<article"), hEnd = html.indexOf("</header>", a), aEnd = html.lastIndexOf("</article>");
  if (a < 0 || hEnd < 0 || aEnd < hEnd) throw new Error(slug + ": expected <article> with a <header> first");
  const cut = hEnd + "</header>".length;
  const inner = html.slice(cut, aEnd);                      // the text and the footnotes
  const jf = path.join(SRC, slug, "jargon.html");
  const jargon = fs.existsSync(jf) ? fs.readFileSync(jf, "utf8").trim() : "";
  const b64 = seal(inner);
  if (open(b64) !== inner) throw new Error(slug + ": round trip failed");
  const sealed =
    "\n" + (jargon ? '<div class="jargon">\n' + jargon + "\n</div>\n" : "<!-- jargon: chloris-src/" + slug + "/jargon.html -->\n") +
    '<div class="locked"><p>this page is sealed. it opens from the link on instagram.</p><p><a href="../">&larr; contents</a></p></div>\n' +
    "<noscript><p>this page opens in a browser with javascript on.</p></noscript>\n" +
    '<script type="application/x-chloris-seal" class="seal">\n' + wrap(b64) + "\n</script>\n";
  const out = html.slice(0, cut) + sealed + html.slice(aEnd);
  fs.mkdirSync(path.join(OUT, slug), { recursive: true });
  fs.writeFileSync(path.join(OUT, slug, "index.html"), out);
  console.log("sealed", slug, inner.length, "chars" + (jargon ? ", with jargon" : ", no jargon yet"));
  n++;
}
console.log(n + " pieces. reader link: https://frisco137.github.io/chloris/#k=" + key.toString("base64url"));
