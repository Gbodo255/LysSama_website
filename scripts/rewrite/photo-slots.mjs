// D-050 — Relève les cadres réels de chaque image/vidéo du clone (out/ servi localement, 1440/810/390) et écrit
// photo-slots.json : { fichier: [rapport largeur/hauteur minimal, maximal] } des cadres visibles.
// photos.mjs s'en sert pour garder le sujet dans le cadre le plus étroit et le plus large.
// Usage : node scripts/rewrite/photo-slots.mjs            (après `npx next build`)
//         node scripts/rewrite/photo-slots.mjs --from=probe.json   (réduit un relevé brut déjà fait)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
const OUT = new URL('./photo-slots.json', import.meta.url);
const from = process.argv.find((a) => a.startsWith('--from='))?.slice(7);
const routes = ['/', '/studio', '/contact', '/journal', '/projects', '/projects/gucci', '/projects/chanel', '/projects/puma', '/projects/adidas', '/projects/nike', '/projects/under-armour',
  '/journal/awards-dont-build-brands', '/journal/fewer-projects-more-attention', '/journal/on-saying-no', '/journal/small-looks-expensive', '/journal/the-best-type-is-invisible', '/journal/the-brief-before-the-brief', '/journal/the-founder-is-the-brand', '/journal/why-we-quote-fixed', '/privacy-policy', '/xx-404'];

async function probe() {
  const { chromium } = require('playwright');
  const out = {};
  const srv = spawn(process.execPath, ['scripts/serve-out.mjs', '--port=4174'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1500));
  const b = await chromium.launch();
  for (const w of [1440, 810, 390]) for (const r of routes) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    try {
      await p.goto('http://localhost:4174' + r, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(2500);
      const H = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += 700) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(60); }
      await p.waitForTimeout(800);
      out[`${w}${r}`] = await p.evaluate(() => [...document.querySelectorAll('img,video')].map((el) => {
        const src = el.currentSrc || el.src || el.querySelector('source')?.src || '';
        if (!/assets\/(images|videos)\//.test(src)) return null;
        const r = el.getBoundingClientRect();
        let vis = r.width > 1 && r.height > 1; for (let q = el; q && vis; q = q.parentElement) { const s = getComputedStyle(q); if (s.display === 'none' || s.visibility === 'hidden') vis = false; }
        return { f: src.split('/').pop().split('?')[0], w: Math.round(r.width), h: Math.round(r.height), vis };
      }).filter(Boolean));
    } catch (e) { out[`${w}${r}`] = []; console.error(w, r, String(e).slice(0, 120)); }
    await p.close();
  }
  await b.close(); srv.kill();
  return out;
}

const raw = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : await probe();
const slots = {};
for (const list of Object.values(raw)) for (const e of Array.isArray(list) ? list : []) {
  if (!e.vis || !e.w || !e.h) continue;
  const a = +(e.w / e.h).toFixed(3), s = (slots[e.f] ??= [a, a]);
  s[0] = Math.min(s[0], a); s[1] = Math.max(s[1], a);
}
fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(slots).sort()), null, 0).replace(/\],/g, '],\n') + '\n');
console.log('cadres relevés :', Object.keys(slots).length);
