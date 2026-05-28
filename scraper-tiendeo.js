"use strict";
/**
 * scraper-tiendeo.js
 * Acessa o tiendeo.com.br a cada 30 minutos e extrai encartes de:
 *   Prezunic · Mundial · Supermarket · Guanabara
 *
 * Instalação:
 *   npm install puppeteer-extra puppeteer-extra-plugin-stealth node-cron express cors fs-extra
 *
 * Uso:
 *   node scraper-tiendeo.js
 */

const puppeteer = require("puppeteer-extra");
const Stealth   = require("puppeteer-extra-plugin-stealth");
const cron      = require("node-cron");
const express   = require("express");
const cors      = require("cors");
const fs        = require("fs-extra");
const path      = require("path");

puppeteer.use(Stealth());

// ─── URLs dos 4 mercados no tiendeo ──────────────────────────────────────────
const MARKETS = [
  {
    id: "prezunic", name: "Prezunic",
    color: "#E8000D", emoji: "🔴",
    tiendeoUrl: "https://www.tiendeo.com.br/Catalogos/prezunic",
  },
  {
    id: "mundial", name: "Supermercados Mundial",
    color: "#F58220", emoji: "🟠",
    tiendeoUrl: "https://www.tiendeo.com.br/Catalogos/supermercados-mundial",
  },
  {
    id: "supermarket", name: "Rede Supermarket",
    color: "#003087", emoji: "🔵",
    tiendeoUrl: "https://www.tiendeo.com.br/Catalogos/rede-supermarket",
  },
  {
    id: "guanabara", name: "Supermercados Guanabara",
    color: "#009245", emoji: "🟢",
    tiendeoUrl: "https://www.tiendeo.com.br/Catalogos/guanabara",
  },
];

const DATA_FILE = path.join(__dirname, "data", "flyers.json");
const LOG_FILE  = path.join(__dirname, "data", "scraper.log");
const PORT      = process.env.PORT || 3001;
const sleep     = ms => new Promise(r => setTimeout(r, ms));

// ─── Logger ───────────────────────────────────────────────────────────────────
async function log(msg, level = "INFO") {
  const line = `[${new Date().toISOString()}] [${level}] ${msg}`;
  console.log(line);
  await fs.ensureDir(path.dirname(LOG_FILE));
  await fs.appendFile(LOG_FILE, line + "\n").catch(() => {});
}

// ─── Abre browser com stealth ─────────────────────────────────────────────────
async function openBrowser() {
  return puppeteer.launch({
    headless: "new",
    args: [
      "--no-sandbox", "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-blink-features=AutomationControlled",
      "--window-size=1366,768", "--lang=pt-BR,pt",
    ],
  });
}

// ─── Scrape de um mercado no tiendeo ─────────────────────────────────────────
async function scrapeMarket(browser, market) {
  const page = await browser.newPage();
  await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36");
  await page.setViewport({ width: 1366, height: 768 });
  await page.setExtraHTTPHeaders({ "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8" });

  try {
    await log(`  [${market.name}] Acessando lista de encartes...`);
    await page.goto(market.tiendeoUrl, { waitUntil: "networkidle2", timeout: 40000 });
    await sleep(2500);

    // Fecha cookie/popup se aparecer
    await page.evaluate(() => {
      for (const sel of ["#onetrust-accept-btn-handler", ".cookie-accept", "[aria-label='Accept']", ".modal-close", ".close-button"]) {
        document.querySelector(sel)?.click();
      }
    });
    await sleep(1000);

    // ── 1. Pega o encarte mais recente (primeiro da lista) ───────────────────
    const flyerLink = await page.evaluate(() => {
      // O tiendeo lista os encartes como cards com link
      const candidates = [
        ...document.querySelectorAll("a[href]"),
      ].filter(a => {
        const href = a.href || "";
        return (
          href.includes("/Catalogos/") ||
          href.includes("/catalogo/") ||
          href.includes("/encarte/") ||
          href.match(/tiendeo\.com\.br\/[^/]+\/[^/]+\/[^/]+-\d+/)
        );
      });
      // Pega a imagem de capa do primeiro encarte
      const first = candidates[0];
      if (!first) return null;
      const img = first.querySelector("img") || first.closest("article")?.querySelector("img");
      return {
        url: first.href,
        coverUrl: img?.src || img?.dataset?.src || null,
      };
    });

    if (!flyerLink) {
      await log(`  [${market.name}] Nenhum encarte encontrado`, "WARN");
      return { ...market, products: [], coverUrl: null, flyerUrl: market.tiendeoUrl, validUntil: null, scrapedAt: new Date().toISOString() };
    }

    await log(`  [${market.name}] Encarte: ${flyerLink.url}`);

    // ── 2. Abre a página do encarte ──────────────────────────────────────────
    await page.goto(flyerLink.url, { waitUntil: "networkidle2", timeout: 40000 });
    await sleep(3000);

    // ── 3. Extrai metadados e produtos ───────────────────────────────────────
    const data = await page.evaluate(() => {
      // Validade
      const validText = document.body.innerText.match(/v[áa]lid[ao]\s+at[eé]\s+(\d{2}\/\d{2}\/\d{4}|\d{2}\/\d{2})/i)?.[1]
        || document.querySelector("time")?.textContent?.trim()
        || null;

      // Imagem de capa
      const coverImg = document.querySelector(
        ".catalog-cover img, .flyer-cover img, [class*='cover'] img, [class*='Cover'] img, main img"
      );
      const coverUrl = coverImg?.src || null;

      // Total de páginas
      const pagesText = document.body.innerText.match(/(\d+)\s*p[áa]gin/i)?.[1];
      const pages = pagesText ? parseInt(pagesText) : 1;

      // ── Extração de produtos ─────────────────────────────────────────────
      // Estratégia A: elementos de produto estruturados
      const productEls = document.querySelectorAll(
        "[class*='product'], [class*='Product'], [class*='offer'], [class*='Offer'], [class*='item'], article"
      );

      let products = [];

      if (productEls.length > 0) {
        products = [...productEls].slice(0, 100).map(el => {
          const nameEl = el.querySelector("[class*='name'], [class*='Name'], [class*='title'], [class*='Title'], h2, h3, h4, p");
          const priceEl = el.querySelector("[class*='price'], [class*='Price'], [class*='valor'], [class*='Valor']");
          const imgEl = el.querySelector("img");
          const linkEl = el.querySelector("a") || el.closest("a");

          const rawPrice = priceEl?.textContent?.replace(/[^\d,]/g, "").replace(",", ".") || "";
          const price = parseFloat(rawPrice) || null;
          const name = nameEl?.textContent?.trim().replace(/\s+/g, " ") || null;

          if (!name || !price || price < 0.1 || price > 9999) return null;

          return {
            name,
            price,
            category: "Geral",
            imageUrl: imgEl?.src || imgEl?.dataset?.src || null,
            productUrl: linkEl?.href || null,
          };
        }).filter(Boolean);
      }

      // Estratégia B: regex no texto da página inteira
      if (products.length < 3) {
        const lines = document.body.innerText.split("\n").map(l => l.trim()).filter(l => l.length > 1);
        const priceRe = /R\$\s?(\d{1,4}[,\.]\d{2})/;
        products = [];
        for (let i = 0; i < lines.length; i++) {
          const m = lines[i].match(priceRe) || lines[i + 1]?.match(priceRe);
          if (m) {
            const price = parseFloat(m[1].replace(",", "."));
            const name = lines[i].replace(priceRe, "").trim();
            if (price > 0.1 && price < 9999 && name.length > 3 && name.length < 100) {
              products.push({ name, price, category: "Geral", imageUrl: null, productUrl: null });
            }
          }
        }
        products = products.slice(0, 80);
      }

      return { coverUrl, validUntil: validText, pages, products };
    });

    return {
      ...market,
      flyerUrl: flyerLink.url,
      coverUrl: data.coverUrl || flyerLink.coverUrl,
      validUntil: data.validUntil,
      pages: data.pages,
      products: data.products,
      scrapedAt: new Date().toISOString(),
    };

  } finally {
    await page.close().catch(() => {});
  }
}

// ─── Scraper principal (todos os 4 mercados) ──────────────────────────────────
async function runScraper() {
  await log("═══════════════════════════════════════════════");
  await log("  INÍCIO — Coleta tiendeo.com.br — 4 mercados");
  await log("═══════════════════════════════════════════════");

  const t0 = Date.now();
  let browser;

  try {
    browser = await openBrowser();
    const flyers = [];

    for (const market of MARKETS) {
      try {
        const result = await scrapeMarket(browser, market);
        flyers.push(result);
        await log(`  ✓ ${market.name}: ${result.products.length} produtos`);
      } catch (err) {
        await log(`  ✗ ${market.name}: ${err.message}`, "ERROR");
        flyers.push({ ...market, products: [], coverUrl: null, flyerUrl: market.tiendeoUrl, validUntil: null, scrapedAt: new Date().toISOString(), error: err.message });
      }
      // Delay entre mercados para não ser bloqueado
      await sleep(2000 + Math.random() * 2000);
    }

    const output = {
      updatedAt: new Date().toISOString(),
      totalProducts: flyers.reduce((s, f) => s + f.products.length, 0),
      flyers,
    };

    await fs.ensureDir(path.dirname(DATA_FILE));
    await fs.writeJson(DATA_FILE, output, { spaces: 2 });

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    await log(`✅ Concluído em ${elapsed}s — ${output.totalProducts} produtos salvos em ${DATA_FILE}`);
    return output;

  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

// ─── API REST ─────────────────────────────────────────────────────────────────
function startApi() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // GET /api/flyers — retorna todos os encartes com produtos, imagens e links
  app.get("/api/flyers", async (req, res) => {
    try {
      const exists = await fs.pathExists(DATA_FILE);
      if (!exists) return res.json({ flyers: [], updatedAt: null, totalProducts: 0 });
      const data = await fs.readJson(DATA_FILE);
      res.json(data);
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // GET /api/products?q=arroz — comparativo de preços entre os mercados
  app.get("/api/products", async (req, res) => {
    try {
      const q = (req.query.q || "").toLowerCase().trim();
      const exists = await fs.pathExists(DATA_FILE);
      if (!exists) return res.json({ products: [], total: 0 });

      const data = await fs.readJson(DATA_FILE);
      const map = {};

      data.flyers.forEach(flyer => {
        (flyer.products || []).forEach(p => {
          if (q && !p.name?.toLowerCase().includes(q)) return;
          const key = (p.name || "").toLowerCase().trim();
          if (!key || !p.price) return;
          if (!map[key]) {
            map[key] = {
              name: p.name,
              category: p.category || "Geral",
              imageUrl: p.imageUrl || null,
              offers: [],
            };
          }
          if (p.imageUrl && !map[key].imageUrl) map[key].imageUrl = p.imageUrl;
          map[key].offers.push({
            marketId: flyer.id,
            market: flyer.name,
            color: flyer.color,
            emoji: flyer.emoji,
            price: p.price,
            productUrl: p.productUrl || flyer.flyerUrl,
            flyerUrl: flyer.flyerUrl,
          });
        });
      });

      const products = Object.values(map).map(p => {
        const sorted = p.offers.sort((a, b) => a.price - b.price);
        return {
          ...p,
          offers: sorted,
          lowestPrice: sorted[0].price,
          highestPrice: sorted.at(-1).price,
          savings: sorted.at(-1).price - sorted[0].price,
          bestMarket: sorted[0].market,
        };
      }).sort((a, b) => a.name.localeCompare(b.name));

      res.json({ products, total: products.length, query: q, updatedAt: data.updatedAt });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // POST /api/scrape — dispara scraper agora
  app.post("/api/scrape", (req, res) => {
    res.json({ ok: true, message: "Scraper iniciado" });
    runScraper().catch(err => log(`Erro scrape manual: ${err.message}`, "ERROR"));
  });

  // GET /api/status
  app.get("/api/status", async (req, res) => {
    const exists = await fs.pathExists(DATA_FILE);
    const data = exists ? await fs.readJson(DATA_FILE).catch(() => null) : null;
    res.json({
      ok: true,
      updatedAt: data?.updatedAt || null,
      totalProducts: data?.totalProducts || 0,
      markets: MARKETS.map(m => m.name),
    });
  });

  app.listen(PORT, () => {
    log(`🌐 API em http://localhost:${PORT}`);
    log(`   GET  /api/flyers       → encartes com produtos, imagens e links`);
    log(`   GET  /api/products?q=  → comparativo de preços`);
    log(`   POST /api/scrape       → coleta agora`);
    log(`   GET  /api/status       → status`);
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  startApi();

  // Roda imediatamente ao iniciar
  await runScraper().catch(e => log(`Erro inicial: ${e.message}`, "ERROR"));

  // Agenda a cada 30 minutos
  cron.schedule("*/30 * * * *", () => {
    log("⏰ Cron — coletando encartes...");
    runScraper().catch(e => log(`Erro cron: ${e.message}`, "ERROR"));
  });

  log("⏱  Cron ativo: coleta a cada 30 minutos");
}

main().catch(async err => {
  await log(`FATAL: ${err.message}`, "ERROR");
  process.exit(1);
});
