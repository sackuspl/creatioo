// Builds the social preview images and the matching head tags for creatioo.pl.
// Every page gets a still JPG (first frame) and, when the card has changing text or photos, an animated GIF.
// Usage: node build.mjs [--images] [--meta] [--lang pl|en|all] [--page home]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const args = process.argv.slice(2);
const flag = name => args.includes(`--${name}`);
const option = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };

const onlyPage = option('page', '');
const langOption = option('lang', 'all');
const languages = langOption === 'all' ? ['pl', 'en'] : [langOption];
const doImages = flag('images') || !flag('meta');
const doMeta = flag('meta') || !flag('images');
const outDir = path.join(root, 'assets', 'images', 'og');
const pageKeys = Object.keys(config.pages).filter(key => !onlyPage || key === onlyPage);

const esc = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const baseName = (key, lang) => `og-${key}${lang === 'en' ? '-en' : ''}`;
const imageName = (key, lang, ext) => `${baseName(key, lang)}.${ext}`;
const imageUrl = (key, lang, ext) => `${config.site}/assets/images/og/${imageName(key, lang, ext)}?v=${config.imageVersion}`;
const pageUrl = (page, lang) => `${config.site}/${lang === 'en' && page.layout !== 'error' ? 'en/' : ''}${page.path}`;
// A page is animated when its text rotates or it shows several projects
const isAnimated = page => page.layout === 'gallery' || Boolean(page.pl.rotate);

export function htmlFor(page, text, lang) {
  const data = {
    layout: page.layout,
    text,
    anim: { ...config.animation, ...(page.animation || {}) },
    logo: '../../assets/images/logo2.png',
    projects: (page.projects || []).map(p => ({ src: `../../assets/images/featured/${p.image}`, name: p.name[lang], kind: p.kind[lang] }))
  };
  const template = fs.readFileSync(path.join(here, 'template.html'), 'utf8');
  return template.replace('{{LANG}}', lang).replace('{{DATA}}', JSON.stringify(data).replace(/</g, '\\u003c'));
}

// Turns the screenshots into one GIF: a shared palette for text cards keeps the still parts identical between
// frames (small files), photos get a palette per frame so they keep their colours.
async function writeGif(frames, target, photos) {
  const gifenc = await import('gifenc');
  const { GIFEncoder, quantize, applyPalette } = gifenc.default || gifenc;
  const { PNG } = await import('pngjs');
  const decoded = frames.map(f => ({ rgba: PNG.sync.read(f.png).data, d: f.d }));
  const merged = [];
  for (const f of decoded) {
    const last = merged[merged.length - 1];
    if (last && Buffer.compare(last.rgba, f.rgba) === 0) last.d += f.d; else merged.push({ ...f });
  }
  let shared = null;
  if (!photos) {
    const sample = merged.filter((_, i) => i % 3 === 0);
    const all = new Uint8Array(sample.reduce((n, f) => n + f.rgba.length, 0));
    let offset = 0; for (const f of sample) { all.set(f.rgba, offset); offset += f.rgba.length; }
    shared = quantize(all, 256, { format: 'rgb565' });
  }
  const gif = GIFEncoder();
  merged.forEach((f, i) => {
    const palette = shared || quantize(f.rgba, 256, { format: 'rgb565' });
    gif.writeFrame(applyPalette(f.rgba, palette, 'rgb565'), 1200, 630, {
      palette: shared && i > 0 ? undefined : palette, first: i === 0, repeat: 0, delay: Math.max(20, Math.round(f.d * 100) * 10)
    });
  });
  gif.finish();
  fs.writeFileSync(target, gif.bytes());
  // Optional size optimisation; the GIF is already valid without it
  try {
    const { default: gifsicle } = await import('gifsicle');
    execFileSync(gifsicle, ['-O3', ...(photos ? ['--lossy=80'] : []), target, '-o', target]);
  } catch (error) {
    console.warn(`  gifsicle skipped (${error.message.split('\n')[0]}), the GIF is bigger but works`);
  }
}

async function renderImages() {
  const { chromium } = await import('playwright');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  for (const key of pageKeys) {
    for (const lang of languages) {
      const definition = config.pages[key];
      const file = path.join(here, `.render-${key}-${lang}.html`);
      fs.writeFileSync(file, htmlFor(definition, definition[lang], lang));
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0));
      const timeline = await page.evaluate(() => window.OG_FRAMES);
      const frames = [];
      for (const frame of timeline) {
        await page.evaluate(f => window.OG_RENDER(f), frame);
        frames.push({ png: await page.screenshot({ type: 'png' }), d: frame.d });
        if (frames.length === 1) {
          // The first frame doubles as the still image for platforms that don't animate (WhatsApp, Facebook, LinkedIn)
          const still = path.join(outDir, imageName(key, lang, 'jpg'));
          await page.screenshot({ path: still, type: 'jpeg', quality: 90 });
          console.log(`image ${path.relative(root, still)} ${(fs.statSync(still).size / 1024).toFixed(0)} KB`);
        }
        if (!isAnimated(definition)) break;
      }
      if (isAnimated(definition)) {
        const target = path.join(outDir, imageName(key, lang, 'gif'));
        await writeGif(frames, target, definition.layout === 'gallery');
        console.log(`image ${path.relative(root, target)} ${(fs.statSync(target).size / 1024).toFixed(0)} KB, ${frames.length} frames`);
      }
      fs.rmSync(file, { force: true });
    }
  }
  await browser.close();
}

// og:image gets the still JPG, which every platform reads, WhatsApp included (it skips GIFs and big files).
// The animated GIF goes in the tag chosen by gifTag in config.json: "twitter" (default) or "og".
function socialBlock(page, key, lang, text, alternate) {
  const locale = lang === 'en' ? 'en_US' : 'pl_PL';
  const other = lang === 'en' ? 'pl_PL' : 'en_US';
  const animated = isAnimated(page);
  const still = imageUrl(key, lang, 'jpg');
  const moving = animated ? imageUrl(key, lang, 'gif') : still;
  const ogImage = animated && config.gifTag === 'og' ? moving : still;
  const twitterImage = animated && config.gifTag !== 'og' ? moving : still;
  const lines = [
    '<!-- og:start -->',
    `<meta property="og:site_name" content="${esc(config.brand)}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:locale" content="${locale}">`,
    `<meta property="og:locale:alternate" content="${other}">`,
    `<meta property="og:url" content="${pageUrl(page, lang)}">`,
    `<meta property="og:title" content="${esc(text.ogTitle)}"${alternate ? ` data-en="${esc(alternate.ogTitle)}"` : ''}>`,
    `<meta property="og:description" content="${esc(text.description)}"${alternate ? ` data-en="${esc(alternate.description)}"` : ''}>`,
    `<meta property="og:image" content="${ogImage}">`,
    `<meta property="og:image:type" content="${ogImage.includes('.gif') ? 'image/gif' : 'image/jpeg'}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(text.alt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(text.ogTitle)}">`,
    `<meta name="twitter:description" content="${esc(text.description)}">`,
    `<meta name="twitter:image" content="${twitterImage}">`,
    `<meta name="twitter:image:alt" content="${esc(text.alt)}">`,
    '<!-- og:end -->'
  ];
  return lines.join('\n');
}

function updateHead(key) {
  const page = config.pages[key];
  const file = path.join(root, page.file);
  let html = fs.readFileSync(file, 'utf8');
  const pl = page.pl, en = page.en;
  html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/, `<title data-en="${esc(en.title)}">${esc(pl.title)}</title>`);
  html = html.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(pl.description)}" data-en="${esc(en.description)}">`);
  html = html.replace(/<!-- og:start -->[\s\S]*?<!-- og:end -->\n?/, '');
  html = html.replace(/[ \t]*<meta (?:property="og:[^"]*"|name="twitter:[^"]*")[^>]*>\n?/g, '');
  const block = socialBlock(page, key, 'pl', pl, en);
  if (/<link rel="canonical"[^>]*>/.test(html)) html = html.replace(/(<link rel="canonical"[^>]*>)\n*/, `$1\n${block}\n`);
  else html = html.replace(/(<meta name="description"[^>]*>)\n*/, `$1\n${block}\n`);
  fs.writeFileSync(file, html);
  console.log(`head ${page.file}`);
}

// Small pages under /en/ so English links get an English preview, then send visitors to the real page.
function writeEnglishEntries() {
  for (const key of pageKeys) {
    const page = config.pages[key];
    if (page.layout === 'error') continue;
    const depth = page.path ? page.path.split('/').filter(Boolean).length + 1 : 1;
    const up = '../'.repeat(depth);
    const target = `${up}${page.path}?lang=en`;
    const text = page.en;
    const dir = path.join(root, 'en', page.path);
    fs.mkdirSync(dir, { recursive: true });
    const body = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(text.title)}</title>
<meta name="description" content="${esc(text.description)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${pageUrl(page, 'en')}">
<meta http-equiv="refresh" content="0;url=${target}">
${socialBlock(page, key, 'en', text, null)}
<link rel="icon" type="image/png" href="${up}assets/images/creatioo-icon.png">
<script>try{localStorage.setItem('language','en')}catch(e){}location.replace(${JSON.stringify(target)})</script>
</head>
<body>
<p><a href="${target}">${esc(text.title)}</a></p>
</body>
</html>
`;
    fs.writeFileSync(path.join(dir, 'index.html'), body);
    console.log(`entry en/${page.path}index.html`);
  }
}

export { config, pageKeys, imageName, isAnimated };

// Run only when called as a script, so other tools can import htmlFor
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (doImages) await renderImages();
  if (doMeta) { pageKeys.forEach(updateHead); writeEnglishEntries(); }
}
