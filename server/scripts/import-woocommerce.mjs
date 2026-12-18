/**
 * One-off migration: WordPress/WooCommerce (callforcake.com) ➜ MERN seed data.
 *
 * Reads the public WooCommerce Store API and the policy pages of the live site,
 * downloads product/slider images (converted to WebP), and writes JSON seed
 * files into src/data/seed. `npm run seed` then loads them into MongoDB.
 *
 *   node scripts/import-woocommerce.mjs [--site https://callforcake.com] [--no-images]
 *
 * Requires the dev dependencies `cheerio` and `sharp`.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const SEED_DIR = path.join(ROOT, 'src/data/seed');
const UPLOADS = path.join(ROOT, 'uploads');
const CLIENT_IMAGES = path.join(ROOT, '../client/public/images');

const args = process.argv.slice(2);
const SITE = (args[args.indexOf('--site') + 1] && args.includes('--site') ? args[args.indexOf('--site') + 1] : 'https://callforcake.com').replace(/\/$/, '');
const SKIP_IMAGES = args.includes('--no-images');
const UA = 'Mozilla/5.0 (compatible; CallForCake-Migration/1.0)';

const decode = (s = '') =>
  cheerio.load(`<p>${s}</p>`)('p').text().replace(/\s+/g, ' ').trim();

async function getJSON(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
async function getText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}
async function getAll(endpoint) {
  const out = [];
  for (let page = 1; page < 50; page++) {
    const sep = endpoint.includes('?') ? '&' : '?';
    const batch = await getJSON(`${SITE}/wp-json/wc/store/v1/${endpoint}${sep}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

/** Pick the srcset candidate closest to `want` px wide (falls back to src). */
function pickSize(image, want = 1024) {
  const cands = (image.srcset || '')
    .split(',')
    .map((s) => s.trim().split(/\s+/))
    .filter((p) => p.length === 2)
    .map(([u, w]) => ({ u, w: parseInt(w, 10) }))
    .filter((c) => c.w >= 600);
  if (!cands.length) return image.src;
  cands.sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want));
  return cands[0].u;
}

async function downloadImage(url, destNoExt, widths) {
  const res = await fetch(url.startsWith('//') ? `https:${url}` : url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const out = {};
  for (const [key, width] of Object.entries(widths)) {
    const file = `${destNoExt}${key === 'main' ? '' : '-' + key}.webp`;
    await sharp(buf).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(file);
    out[key] = file;
  }
  return out;
}

/** Keep only simple, safe markup from WordPress content. */
function cleanHtml(html) {
  const $ = cheerio.load(`<div id="root">${html}</div>`);
  $('script,style,noscript,form,iframe,img,svg').remove();
  $('a[href="#"]').remove();
  const allowed = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'a', 'strong', 'b', 'em', 'i', 'br', 'u']);
  const walk = (el) => {
    $(el)
      .children()
      .each((_, c) => {
        walk(c);
        const tag = c.tagName?.toLowerCase();
        if (!allowed.has(tag)) {
          $(c).replaceWith($(c).contents());
          return;
        }
        const href = $(c).attr('href');
        for (const attr of Object.keys(c.attribs || {})) $(c).removeAttr(attr);
        if (tag === 'a' && href) {
          $(c).attr('href', href.replace(/^https?:\/\/(www\.)?callforcake\.com/i, '') || '/');
        }
      });
  };
  walk($('#root')[0]);
  return $('#root')
    .html()
    .replace(/\n\s*\n+/g, '\n')
    .replace(/<p>\s*(&nbsp;)?\s*<\/p>/g, '')
    .trim();
}

async function importPage(slug) {
  const html = await getText(`${SITE}/${slug}/`);
  const $ = cheerio.load(html);
  const holder = $('.mkdf-content .mkdf-content-inner').first();
  let title = holder.find('h1').first().text().trim() || decode($('title').text().split('–')[0]);
  holder.find('h1').first().remove();
  if (slug === 'about-us') {
    // The About template renders its own "Welcome…" / "About Us" headings.
    title = holder.find('h2').first().text().trim() || 'About Us';
    holder.find('h5').first().remove();
    holder.find('h2').first().remove();
  }
  return { slug, title, content: cleanHtml(holder.html() || '').replace(/>\s+</g, '><') };
}

async function main() {
  await fs.mkdir(SEED_DIR, { recursive: true });
  await fs.mkdir(path.join(UPLOADS, 'products'), { recursive: true });
  await fs.mkdir(path.join(UPLOADS, 'site'), { recursive: true });
  await fs.mkdir(CLIENT_IMAGES, { recursive: true });

  console.log(`→ Importing from ${SITE}`);
  const [categories, products, variations, popular, ordered] = await Promise.all([
    getAll('products/categories'),
    getAll('products?orderby=date&order=desc'),
    getAll('products?type=variation'),
    getAll('products?orderby=popularity&order=desc'),
    getAll('products?orderby=menu_order&order=asc'),
  ]);
  console.log(`  ${products.length} products, ${variations.length} variations, ${categories.length} categories`);

  const varById = new Map(variations.map((v) => [v.id, v]));
  const popRank = new Map(popular.map((p, i) => [p.id, i]));
  const menuRank = new Map(ordered.map((p, i) => [p.id, i]));

  const catSeed = categories.map((c, i) => ({
    name: decode(c.name),
    slug: c.slug,
    description: decode(c.description || ''),
    sortOrder: i,
  }));

  const now = Date.now();
  const prodSeed = [];
  for (const [i, p] of products.entries()) {
    const minor = p.prices.currency_minor_unit ?? 2;
    const money = (v) => (v == null || v === '' ? undefined : Number(v) / 10 ** minor);

    const attributes = p.attributes
      .filter((a) => a.has_variations)
      .map((a) => ({ name: decode(a.name), options: a.terms.map((t) => decode(t.name)) }));

    const termName = (attrName, value) => {
      const attr = p.attributes.find((a) => decode(a.name) === decode(attrName));
      const term = attr?.terms.find((t) => t.slug === value || decode(t.name) === decode(value) || t.slug === String(value).toLowerCase());
      return term ? decode(term.name) : decode(value);
    };

    const vars = p.variations
      .map((v) => {
        const full = varById.get(v.id);
        if (!full) return null;
        const attrs = {};
        for (const a of v.attributes) attrs[decode(a.name)] = termName(a.name, a.value);
        return {
          attributes: attrs,
          price: money(full.prices.price),
          regularPrice: money(full.prices.regular_price),
          salePrice: full.on_sale ? money(full.prices.sale_price) : undefined,
          sku: full.sku || '',
          inStock: full.is_in_stock !== false,
        };
      })
      .filter(Boolean);

    const images = [];
    for (const [k, img] of p.images.entries()) {
      const base = `${p.slug}${k ? '-' + k : ''}`;
      if (!SKIP_IMAGES) {
        try {
          await downloadImage(pickSize(img), path.join(UPLOADS, 'products', base), { main: 1000, thumb: 480 });
        } catch (err) {
          console.warn(`  ! image failed for ${p.slug}: ${err.message}`);
          continue;
        }
      }
      images.push({ url: `/uploads/products/${base}.webp`, thumb: `/uploads/products/${base}-thumb.webp`, alt: decode(img.alt) || decode(p.name) });
    }
    process.stdout.write(`  ✓ ${p.slug}\n`);

    prodSeed.push({
      name: decode(p.name),
      slug: p.slug,
      shortDescription: decode(p.short_description),
      description: cleanHtml(p.description),
      images,
      categories: p.categories.map((c) => c.slug),
      attributes,
      variations: vars,
      menuOrder: menuRank.get(p.id) ?? i,
      totalSales: Math.max(0, (popular.length - (popRank.get(p.id) ?? popular.length)) * 7),
      // Preserve "newest first" ordering from WooCommerce.
      createdAt: new Date(now - i * 60_000).toISOString(),
      status: 'published',
      wcId: p.id,
    });
  }

  // Homepage sections as configured on the live site.
  const home = await getText(`${SITE}/`);
  const $home = cheerio.load(home);
  const sectionSlugs = [];
  $home('.mkdf-pl-holder').each((_, el) => {
    const slugs = [];
    $home(el)
      .find('.mkdf-pli-title a, h5 a, a.woocommerce-LoopProduct-link, .mkdf-pli-link')
      .each((_, a) => {
        const m = ($home(a).attr('href') || '').match(/\/product\/([^/]+)/);
        if (m && !slugs.includes(m[1])) slugs.push(m[1]);
      });
    sectionSlugs.push(slugs);
  });
  const featured = sectionSlugs[1] || [];
  for (const p of prodSeed) {
    const idx = featured.indexOf(p.slug);
    p.featuredOrder = idx === -1 ? null : idx;
  }

  // Hero slides.
  const slides = [];
  for (const [i, s] of $home('rs-slide').toArray().entries()) {
    const bg = $home(s).find('img.rev-slidebg').attr('data-lazyload') || $home(s).find('img').first().attr('src');
    const layers = $home(s)
      .find('rs-layer')
      .toArray()
      .map((l) => $home(l).text().replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const file = `slide-${i + 1}`;
    if (bg && !SKIP_IMAGES) await downloadImage(bg, path.join(UPLOADS, 'site', file), { main: 1920 });
    const link = /plum/i.test(layers.join(' ')) ? '/product/plum-cake' : '/product-category/christmas-cakes';
    slides.push({ image: `/uploads/site/${file}.webp`, subtitle: layers[0] || '', title: layers[1] || '', link });
  }

  // Brand images used by the static layout.
  if (!SKIP_IMAGES) {
    const logo = await fetch(`${SITE}/wp-content/uploads/2024/09/cropped-logo.png`, { headers: { 'User-Agent': UA } });
    await fs.writeFile(path.join(CLIENT_IMAGES, 'logo.png'), Buffer.from(await logo.arrayBuffer()));
    await sharp(path.join(CLIENT_IMAGES, 'logo.png')).resize(64, 64).png().toFile(path.join(CLIENT_IMAGES, 'favicon.png'));
    const about = cheerio.load(await getText(`${SITE}/about-us/`));
    const aboutImgs = about('.mkdf-content img').toArray().map((im) => about(im).attr('src')).filter(Boolean);
    for (const [i, src] of aboutImgs.entries()) {
      await downloadImage(src, path.join(UPLOADS, 'site', `about-${i + 1}`), { main: 900 });
    }
  }

  // Content pages.
  const pages = [];
  for (const slug of ['about-us', 'privacy-policy', 'terms-conditions', 'shipping-policy', 'refund-and-cancellation-policy']) {
    try {
      pages.push(await importPage(slug));
      console.log(`  ✓ page ${slug}`);
    } catch (err) {
      console.warn(`  ! page ${slug}: ${err.message}`);
    }
  }

  await fs.writeFile(path.join(SEED_DIR, 'categories.json'), JSON.stringify(catSeed, null, 2));
  await fs.writeFile(path.join(SEED_DIR, 'products.json'), JSON.stringify(prodSeed, null, 2));
  await fs.writeFile(path.join(SEED_DIR, 'pages.json'), JSON.stringify(pages, null, 2));
  await fs.writeFile(path.join(SEED_DIR, 'slides.json'), JSON.stringify(slides, null, 2));
  console.log('✅ Seed files written to src/data/seed');
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
