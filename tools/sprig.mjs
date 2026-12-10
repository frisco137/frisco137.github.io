// Generate small grainy botanical sprigs as SVG (original artwork, drawn from code).
// Usage: node sprig.mjs OUT.svg SEED PALETTE [mirror]     PALETTE: blush | blue
// Grain and soft edges come from SVG filters (feTurbulence + feDisplacementMap).
import { writeFileSync } from "node:fs";

const PALETTES = {
  blush: {
    petals: ["#e8c4bb", "#ddaca2", "#f1ddd6", "#d4a39a", "#efe6da"],
    centre: "#c4a15a", centreDot: "#8e7039",
    leaves: ["#a5b29b", "#93a38b", "#b8c1aa", "#8a9a83"],
    stem: "#8c8174",
  },
  blue: {
    petals: ["#bccad6", "#a9bacb", "#eae6de", "#d2dbe3", "#9fb0c2"],
    centre: "#b89a58", centreDot: "#5d6b80",
    leaves: ["#a2b0a0", "#8e9f8f", "#b5c0b1", "#87998a"],
    stem: "#867d72",
  },
};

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
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
          u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
};
const bezAngle = (p0, p1, p2, t) => {
  const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
};

class Sprig {
  constructor(seed, pal) {
    const rnd = mulberry32(seed);
    this.rand = rnd;
    this.uni = (a, b) => a + (b - a) * rnd();
    this.int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    this.pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    this.p = PALETTES[pal];
    this.stems = []; this.leaves = []; this.flowers = [];
  }

  stem(p0, p1, p2, w) {
    this.stems.push(`<path d="M${f(p0[0])} ${f(p0[1])} Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}" stroke-width="${f(w)}"/>`);
  }

  leaf(x, y, ang, L, W) {
    const c = this.pick(this.p.leaves);
    const d = `M0 0 C${f(L * .28)} ${f(-W)} ${f(L * .72)} ${f(-W * .9)} ${f(L)} 0 C${f(L * .7)} ${f(W * .85)} ${f(L * .3)} ${f(W)} 0 0Z`;
    this.leaves.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})"><path d="${d}" fill="${c}"/>` +
      `<path d="M${f(L * .06)} 0 Q${f(L * .5)} ${f(-W * .12)} ${f(L * .9)} 0" fill="none" stroke="#7d8e77" stroke-width=".45" opacity=".7"/></g>`);
  }

  blossom(x, y, rad) {
    const c = this.pick(this.p.petals);
    const rot = this.uni(0, 72);
    let petals = "";
    for (let k = 0; k < 5; k++)
      petals += `<ellipse cx="0" cy="${f(-rad * .6)}" rx="${f(rad * .46)}" ry="${f(rad * .6)}" transform="rotate(${f(rot + 72 * k + this.uni(-6, 6))})"/>`;
    const dots = [0.3, 2.2, 4.1].map((a) =>
      `<circle cx="${f(rad * .16 * Math.cos(a))}" cy="${f(rad * .16 * Math.sin(a))}" r="${f(rad * .06)}"/>`).join("");
    this.flowers.push(`<g transform="translate(${f(x)} ${f(y)})">` +
      `<g fill="${c}" fill-opacity=".9" stroke="#b49a90" stroke-opacity=".35" stroke-width=".35">${petals}</g>` +
      `<circle r="${f(rad * .24)}" fill="${this.p.centre}"/><g fill="${this.p.centreDot}">${dots}</g></g>`);
  }

  bud(x, y, ang, s) {
    const c = this.pick(this.p.petals);
    this.flowers.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang + 90)})">` +
      `<ellipse cx="0" cy="${f(-s)}" rx="${f(s * .55)}" ry="${f(s)}" fill="${c}"/>` +
      `<path d="M0 0 Q${f(-s * .7)} ${f(-s * .6)} ${f(-s * .35)} ${f(-s * 1.1)} M0 0 Q${f(s * .7)} ${f(-s * .6)} ${f(s * .35)} ${f(-s * 1.1)}" fill="none" stroke="${this.p.leaves[3]}" stroke-width=".7"/></g>`);
  }

  cluster(x, y, ang, n, size) {
    this.blossom(x, y, size * this.uni(.95, 1.1));
    for (let i = 0; i < n; i++) {
      const a = ((ang + this.uni(-75, 75)) * Math.PI) / 180;
      const dist = size * this.uni(1.6, 2.4);
      const bx = x + dist * Math.cos(a), by = y + dist * Math.sin(a);
      const mx = (x + bx) / 2 + this.uni(-2, 2), my = (y + by) / 2 + this.uni(-2, 2);
      this.stem([x, y], [mx, my], [bx, by], .55);
      if (this.rand() < .3) this.bud(bx, by, (a * 180) / Math.PI, size * .55);
      else this.blossom(bx, by, size * this.uni(.6, .9));
    }
  }

  branch(p0, p1, p2, w, nLeaves, tip) {
    this.stem(p0, p1, p2, w);
    for (let k = 0; k < nLeaves; k++) {
      const t = .25 + (.6 * (k + this.uni(-.1, .1))) / Math.max(nLeaves, 1);
      const [x, y] = bez(p0, p1, p2, t);
      const side = k % 2 ? 1 : -1;
      this.leaf(x, y, bezAngle(p0, p1, p2, t) + side * this.uni(38, 58), this.uni(11, 17), this.uni(3.6, 5));
    }
    if (tip) this.cluster(p2[0], p2[1], bezAngle(p0, p1, p2, 1), this.int(2, 4), this.uni(6, 7.2));
  }

  // Side branches off a stem, each ending in a cluster.
  sideBranches(p0, p1, p2, specs, w) {
    for (const [t, side, length] of specs) {
      const [x, y] = bez(p0, p1, p2, t);
      const a = ((bezAngle(p0, p1, p2, t) + side * this.uni(34, 50)) * Math.PI) / 180;
      const ex = x + length * Math.cos(a), ey = y + length * Math.sin(a);
      const perp = a + (side * Math.PI) / 2;
      const cx = (x + ex) / 2 + 6 * Math.cos(perp), cy = (y + ey) / 2 + 6 * Math.sin(perp);
      this.branch([x, y], [cx, cy], [ex, ey], w, this.int(1, 2), true);
    }
  }

  build(shape) {
    if (shape === "long") {
      // A tall branch for the plate layout: main stem, one secondary stem, many side twigs.
      const p0 = [86, 556], p1 = [44, 320], p2 = [140, 44];
      const q0 = bez(p0, p1, p2, .44), q1 = [150, 280], q2 = [192, 168];
      this.sideBranches(q0, q1, q2, [[.4, -1, 34], [.7, 1, 28]], .8);
      this.branch(q0, q1, q2, 1.1, 3, true);
      this.sideBranches(p0, p1, p2, [
        [.17, -1, 42], [.27, 1, 54], [.36, -1, 58], [.5, -1, 46], [.58, 1, 50],
        [.67, -1, 44], [.75, 1, 40], [.83, -1, 32], [.91, 1, 24]], .9);
      this.branch(p0, p1, p2, 1.7, 9, true);
      return;
    }
    const p0 = [40, 248], p1 = [52, 150], p2 = [128, 42];
    this.sideBranches(p0, p1, p2, [[.26, -1, 44], [.42, 1, 52], [.58, -1, 40], [.74, 1, 34], [.86, -1, 26]], .9);
    this.branch(p0, p1, p2, 1.5, 5, true);
  }
}

export function svg(seed, pal, mirror = false, shape = "short") {
  const s = new Sprig(seed, pal);
  s.build(shape);
  const [W, H] = shape === "long" ? [220, 560] : [170, 260];
  const flip = mirror ? ` transform="translate(${W} 0) scale(-1 1)"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
  <filter id="paint" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="${seed}" result="warp"/>
    <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="soft"/>
    <feTurbulence type="fractalNoise" baseFrequency=".95" numOctaves="2" seed="${seed + 11}" result="noise"/>
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.5 0 0 0 1.42" result="grain"/>
    <feComposite in="soft" in2="grain" operator="in"/>
  </filter>
</defs>
<g filter="url(#paint)"${flip}>
  <g fill="none" stroke="${s.p.stem}" stroke-linecap="round">${s.stems.join("")}</g>
  <g opacity=".92">${s.leaves.join("")}</g>
  <g>${s.flowers.join("")}</g>
</g>
</svg>
`;
}

// Usage: node sprig.mjs OUT.svg SEED PALETTE [mirror|plain] [short|long]
const [out, seed, pal, mirror, shape] = process.argv.slice(2);
if (out) writeFileSync(out, svg(Number(seed), pal, mirror === "mirror", shape || "short"));
