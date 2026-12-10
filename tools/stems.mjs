// Narrow painted wildflower stems (original artwork, drawn from code).
// Usage: node stems.mjs OUT.svg SEED
// Watercolour look: tapered brush-stroke shapes, darker pooled edges,
// low-frequency mottling and fine granulation (SVG filters).
import { writeFileSync } from "node:fs";

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (v) => (Math.round(v * 100) / 100).toString();
const bez = (p0, p1, p2, t) => {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
};
const tangent = (p0, p1, p2, t) => {
  const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  const n = Math.hypot(dx, dy) || 1;
  return [dx / n, dy / n];
};
const deg = (r) => (r * 180) / Math.PI;

const PAL = {
  stem: ["#6f6b33", "#7a7438", "#66632f", "#747a3c"],
  lav: ["#8a74b8", "#9c86c6", "#7b63a8", "#ad98d2", "#9178bd"],
  bell: ["#7d62a6", "#8f6db3", "#6d5596", "#a184c2"],
  star: ["#6a58a6", "#7c68b6", "#5c4b93", "#8a77c0"],
  pink: ["#b98aa6", "#c79bb3", "#a87896"],
};

class Painter {
  constructor(seed) {
    const r = mulberry32(seed);
    this.r = r;
    this.u = (a, b) => a + (b - a) * r();
    this.pick = (a) => a[Math.floor(r() * a.length)];
    this.green = []; this.bloom = [];
  }

  // A brush stroke along a quadratic curve; width(t) gives the half-width profile.
  stroke(layer, p0, p1, p2, width, color, n = 28) {
    const L = [], R = [];
    const wob = this.u(0, 6.28);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const [x, y] = bez(p0, p1, p2, t);
      const [tx, ty] = tangent(p0, p1, p2, t);
      const w = Math.max(0.08, width(t) * (1 + 0.12 * Math.sin(wob + t * 9)));
      L.push([x - ty * w, y + tx * w]);
      R.push([x + ty * w, y - tx * w]);
    }
    const pts = L.concat(R.reverse());
    const d = "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L") + "Z";
    this.shape(layer, d, color);
  }

  shape(layer, d, color, extra = "") {
    layer.push(`<path d="${d}" fill="${color}" fill-opacity=".72" stroke="${color}" stroke-opacity=".55" stroke-width=".55" stroke-linejoin="round"${extra}/>`);
  }

  // Petal: teardrop from the centre outwards, pointing along angle a (radians).
  petal(layer, x, y, a, len, wid, color) {
    const d = `M0 0 C${f(-wid * .55)} ${f(-len * .3)} ${f(-wid)} ${f(-len * .78)} 0 ${f(-len)} ` +
      `C${f(wid)} ${f(-len * .78)} ${f(wid * .55)} ${f(-len * .3)} 0 0Z`;
    layer.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg(a) + 90)})">` +
      `<path d="${d}" fill="${color}" fill-opacity=".74" stroke="${color}" stroke-opacity=".6" stroke-width=".5"/></g>`);
  }

  leaf(x, y, a, len, wid) {
    const ex = x + len * Math.cos(a), ey = y + len * Math.sin(a);
    const bend = this.u(-.25, .25);
    const cx = (x + ex) / 2 - (ey - y) * bend, cy = (y + ey) / 2 + (ex - x) * bend;
    this.stroke(this.green, [x, y], [cx, cy], [ex, ey], (t) => wid * Math.pow(Math.sin(Math.PI * Math.min(t * 1.08, 1)), .8), this.pick(PAL.stem), 18);
  }

  stem(p0, p1, p2, w0) {
    this.stroke(this.green, p0, p1, p2, (t) => w0 * (1 - .6 * t) + .3, this.pick(PAL.stem));
  }

  leavesAlong(p0, p1, p2, ts, len) {
    ts.forEach((t, k) => {
      const [x, y] = bez(p0, p1, p2, t);
      const [tx, ty] = tangent(p0, p1, p2, t);
      const side = k % 2 ? 1 : -1;
      const a = Math.atan2(ty, tx) + side * this.u(.35, .6);
      this.leaf(x, y, a, len * this.u(.8, 1.15), this.u(1.6, 2.4));
    });
  }

  // ---- flower types ----
  lavender(p0, p1, p2, from) {
    this.stem(p0, p1, p2, .95);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = from + (1 - from) * (i / (n - 1));
      const [x, y] = bez(p0, p1, p2, t);
      const [tx, ty] = tangent(p0, p1, p2, t);
      const ang = Math.atan2(ty, tx);
      const s = 1 - .45 * (i / n);                      // smaller towards the tip
      for (const side of [-1, 1]) {
        if (i === n - 1 && side === 1) continue;
        const a = ang + side * this.u(.45, .75);
        this.petal(this.bloom, x, y, a, 13 * s * this.u(.85, 1.1), 4.4 * s, this.pick(PAL.lav));
      }
      if (this.r() < .5) this.petal(this.bloom, x, y, ang + this.u(-.15, .15), 8 * s, 3.4 * s, this.pick(PAL.lav));
    }
  }

  bellflower(p0, p1, p2) {
    this.stem(p0, p1, p2, 1.1);
    for (const t of [.62, .74, .86, 1]) {
      const [x, y] = bez(p0, p1, p2, t);
      const [tx, ty] = tangent(p0, p1, p2, t);
      const side = this.r() < .5 ? -1 : 1;
      const a = Math.atan2(ty, tx) + side * this.u(.5, .9);
      const L = t === 1 ? 6 : this.u(10, 15);
      const ex = x + L * Math.cos(a), ey = y + L * Math.sin(a);
      this.stroke(this.green, [x, y], [(x + ex) / 2, (y + ey) / 2 + 1.5], [ex, ey], () => .45, this.pick(PAL.stem), 8);
      const c = this.pick(PAL.bell);
      const down = Math.PI / 2 + side * .5;             // nodding
      for (const da of [-.42, 0, .42]) this.petal(this.bloom, ex, ey, down + da, this.u(15, 18), 5.4, c);
    }
  }

  starflower(p0, p1, p2) {
    this.stem(p0, p1, p2, 1.1);
    const heads = [[1, 0], [.84, -1], [.76, 1]];
    for (const [t, side] of heads) {
      let [x, y] = bez(p0, p1, p2, t);
      if (side) {
        const [tx, ty] = tangent(p0, p1, p2, t);
        const a = Math.atan2(ty, tx) + side * this.u(.5, .8);
        const L = this.u(14, 20);
        const ex = x + L * Math.cos(a), ey = y + L * Math.sin(a);
        this.stroke(this.green, [x, y], [(x + ex) / 2 + side * 2, (y + ey) / 2], [ex, ey], (q) => .55 * (1 - .4 * q), this.pick(PAL.stem), 10);
        x = ex; y = ey;
      }
      const c = this.pick(PAL.star), rot = this.u(0, 1.2);
      for (let k = 0; k < 5; k++) this.petal(this.bloom, x, y, rot + k * 1.2566 + this.u(-.12, .12), this.u(13, 16), 5, c);
      this.bloom.push(`<circle cx="${f(x)}" cy="${f(y)}" r="2.4" fill="#f4efe4" fill-opacity=".95"/>`);
    }
  }

  buds(p0, p1, p2) {
    this.stem(p0, p1, p2, .9);
    for (const t of [.7, .8, .9, 1]) {
      const [x, y] = bez(p0, p1, p2, t);
      const [tx, ty] = tangent(p0, p1, p2, t);
      const ang = Math.atan2(ty, tx) + (this.r() < .5 ? -1 : 1) * this.u(.2, .5);
      this.petal(this.bloom, x, y, ang, this.u(9, 11.5), 3.8, this.pick(PAL.pink));
    }
  }

  build() {
    const B = [100, 592];
    const j = () => this.u(-6, 6);
    // grass blades first (behind)
    this.stroke(this.green, [B[0] - 2, B[1]], [86 + j(), 470], [64 + j(), 380], (t) => 1.7 * (1 - t) + .1, this.pick(PAL.stem));
    this.stroke(this.green, [B[0] + 2, B[1]], [116 + j(), 480], [138 + j(), 410], (t) => 1.5 * (1 - t) + .1, this.pick(PAL.stem));

    const lavA = [[B[0] - 5, B[1]], [96 + j(), 330], [76 + j(), 40]];
    const lavB = [[B[0] + 4, B[1]], [108 + j(), 360], [122 + j(), 112]];
    const bell = [[B[0] - 9, B[1] - 2], [70 + j(), 380], [40 + j(), 214]];
    const star = [[B[0] + 9, B[1] - 2], [140 + j(), 420], [162 + j(), 262]];
    const bud = [[B[0], B[1]], [102 + j(), 420], [104 + j(), 250]];

    this.leavesAlong(...lavA, [.22, .34], 26);
    this.leavesAlong(...bell, [.3, .46], 22);
    this.leavesAlong(...star, [.28, .5], 24);

    this.bellflower(...bell);
    this.starflower(...star);
    this.buds(...bud);
    this.lavender(...lavB, .66);
    this.lavender(...lavA, .6);
  }
}

export function svg(seed) {
  const p = new Painter(seed);
  p.build();
  // g = grain strength (0 none .. 1 strong); m = mottling strength
  const filter = (id, s, g, m, warp) => `
  <filter id="${id}" x="-8%" y="-4%" width="116%" height="108%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${s}" result="warp"/>
    <feDisplacementMap in="SourceGraphic" in2="warp" scale="${warp}" xChannelSelector="R" yChannelSelector="G" result="wob"/>
    <feGaussianBlur in="wob" stdDeviation=".3" result="soft"/>
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${s + 7}" result="hi"/>
    <feColorMatrix in="hi" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${f(-2 * g)} 0 0 0 ${f(1 + g)}" result="grain"/>
    <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="${s + 3}" result="lo"/>
    <feColorMatrix in="lo" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${f(2 * m)} 0 0 0 ${f(1 - m)}" result="mottle"/>
    <feComposite in="grain" in2="mottle" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="mask"/>
    <feComposite in="soft" in2="mask" operator="in"/>
  </filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 600" width="200" height="600">
<defs>${filter("wcg", seed, .55, .3, 1.8)}${filter("wcb", seed + 50, .85, .45, 2.6)}
</defs>
<g filter="url(#wcg)">${p.green.join("")}</g>
<g filter="url(#wcb)">${p.bloom.join("")}</g>
</svg>
`;
}

const [out, seed] = process.argv.slice(2);
if (out) writeFileSync(out, svg(Number(seed)));
