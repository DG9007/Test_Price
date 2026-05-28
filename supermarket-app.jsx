import { useState, useEffect, useRef, useCallback } from "react";

// ─── URL da API do scraper (ajuste se necessário) ─────────────────────────────
const API = "http://localhost:3001";

// ─── Metadados visuais dos mercados ───────────────────────────────────────────
const MARKET_STYLE = {
  prezunic:    { color: "#E8000D", accent: "#FF4D52", emoji: "🔴" },
  mundial:     { color: "#F58220", accent: "#FF9F45", emoji: "🟠" },
  supermarket: { color: "#003087", accent: "#1A4FBD", emoji: "🔵" },
  guanabara:   { color: "#009245", accent: "#00B357", emoji: "🟢" },
};

const fmt = n => n == null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const CAT_EMOJI = { grãos:"🌾", óleos:"🫙", laticínio:"🥛", mercearia:"🍬", bebida:"🥤", massa:"🍝", carne:"🍗", limpeza:"🧹", higiene:"🧻", biscoito:"🍪", congelado:"🧊", peixe:"🐟", frios:"🧀", sobremesa:"🍦", padaria:"🥖" };

function getEmoji(name = "") {
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(CAT_EMOJI)) {
    if (lower.includes(k)) return v;
  }
  return "🛒";
}

// ─── Componente de imagem com fallback ────────────────────────────────────────
function ProductImg({ src, name, size = 56, radius = 10 }) {
  const [ok, setOk] = useState(!!src);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => { setOk(!!src); setLoaded(false); }, [src]);

  if (!ok || !src) {
    return (
      <div style={{ width: size, height: size, borderRadius: radius, flexShrink: 0, background: "linear-gradient(135deg,#f0f0f3,#e6e6eb)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38 }}>
        {getEmoji(name)}
      </div>
    );
  }
  return (
    <div style={{ width: size, height: size, borderRadius: radius, flexShrink: 0, overflow: "hidden", background: "#f8f8fa", position: "relative" }}>
      {!loaded && <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,#f0f0f0 25%,#e4e4e4 50%,#f0f0f0 75%)", backgroundSize: "400px", animation: "shimmer 1.4s infinite" }} />}
      <img src={src} alt={name}
        onLoad={() => setLoaded(true)}
        onError={() => setOk(false)}
        style={{ width: "100%", height: "100%", objectFit: "contain", padding: 3, opacity: loaded ? 1 : 0, transition: "opacity 0.25s" }} />
    </div>
  );
}

// ─── Card de produto na busca ─────────────────────────────────────────────────
function ProductCard({ product, index }) {
  const [open, setOpen] = useState(false);
  const best = product.offers[0];
  const max = product.highestPrice;

  return (
    <div style={{ background: "#fff", border: open ? `2px solid ${best.color}` : "1.5px solid #E8E8EE", borderRadius: 14, overflow: "hidden", transition: "all 0.2s", boxShadow: open ? `0 8px 32px ${best.color}22` : "0 2px 6px rgba(0,0,0,0.04)", animation: `fadeSlide 0.25s ease ${Math.min(index * 0.03, 0.3)}s both` }}>

      {/* Linha principal — clicável para expandir */}
      <div onClick={() => setOpen(o => !o)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 13px", cursor: "pointer" }}>

        {/* Imagem clicável abre o produto */}
        <a href={product.productUrl || best.productUrl || best.flyerUrl || "#"}
          target="_blank" rel="noreferrer"
          onClick={e => e.stopPropagation()}
          title="Ver produto no site do mercado"
          style={{ flexShrink: 0 }}>
          <ProductImg src={product.imageUrl} name={product.name} size={56} radius={9} />
        </a>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "'Outfit',sans-serif", fontWeight: 700, fontSize: 13, color: "#111", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {product.name}
          </div>
          <div style={{ fontSize: 10, color: "#bbb", marginTop: 2, fontFamily: "'JetBrains Mono',monospace" }}>
            {product.category} · {product.offers.length} mercado{product.offers.length > 1 ? "s" : ""}
          </div>
          {/* Mini barras comparativas */}
          {!open && product.offers.length > 1 && (
            <div style={{ display: "flex", gap: 3, marginTop: 6, alignItems: "flex-end", height: 10 }}>
              {product.offers.map(o => (
                <div key={o.marketId} title={`${o.market}: ${fmt(o.price)}`}
                  style={{ flex: 1, height: Math.max(3, Math.round((o.price / max) * 10)), borderRadius: 2, background: o.price === product.lowestPrice ? o.color : "#E0E0E0", transition: "height 0.3s" }} />
              ))}
            </div>
          )}
        </div>

        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 800, fontSize: 16, color: best.color }}>
            {fmt(product.lowestPrice)}
          </div>
          <div style={{ fontSize: 10, color: "#bbb", marginTop: 1 }}>{best.emoji} {best.market.split(" ")[0]}</div>
          {product.savings > 0.5 && (
            <div style={{ fontSize: 10, color: "#43A047", fontWeight: 700 }}>-{fmt(product.savings)}</div>
          )}
        </div>

        <div style={{ fontSize: 12, color: "#ccc", flexShrink: 0 }}>{open ? "▲" : "▼"}</div>
      </div>

      {/* Comparativo expandido — cada linha é link para o encarte */}
      {open && (
        <div style={{ borderTop: "1px solid #F2F2F2", padding: "10px 13px 13px" }}>
          {product.savings > 0.5 && (
            <div style={{ marginBottom: 8, padding: "6px 11px", background: "#F0FFF4", border: "1px solid #A5D6A7", borderRadius: 8, fontSize: 11, color: "#2E7D32" }}>
              💰 Economize <strong>{fmt(product.savings)}</strong> comprando no <strong>{product.bestMarket}</strong>
            </div>
          )}
          {product.offers.map((o, i) => (
            <a key={o.marketId}
              href={o.productUrl || o.flyerUrl || "#"}
              target="_blank" rel="noreferrer"
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", marginBottom: 5, borderRadius: 10, background: i === 0 ? `${o.color}0F` : "#FAFAFA", border: `1.5px solid ${i === 0 ? o.color + "44" : "#EFEFEF"}`, textDecoration: "none", transition: "background 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.background = i === 0 ? `${o.color}1E` : "#F2F2F2"}
              onMouseLeave={e => e.currentTarget.style.background = i === 0 ? `${o.color}0F` : "#FAFAFA"}>
              <span style={{ fontSize: 18 }}>{o.emoji}</span>
              <span style={{ flex: 1, fontFamily: "'Outfit',sans-serif", fontSize: 12, fontWeight: i === 0 ? 700 : 500, color: "#222" }}>
                {o.market}
                {i === 0 && <span style={{ marginLeft: 6, fontSize: 9, background: o.color, color: "#fff", padding: "2px 7px", borderRadius: 10, fontWeight: 700 }}>MENOR PREÇO</span>}
              </span>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: 13, color: i === 0 ? o.color : "#999" }}>{fmt(o.price)}</span>
              <span style={{ fontSize: 11, color: "#bbb" }}>↗</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Card de encarte ──────────────────────────────────────────────────────────
function FlyerCard({ flyer }) {
  const style = MARKET_STYLE[flyer.id] || { color: "#333", accent: "#666", emoji: "🏪" };
  const [open, setOpen] = useState(false);
  const products = flyer.products || [];
  const shown = open ? products : products.slice(0, 5);

  return (
    <div style={{ background: "#fff", borderRadius: 18, overflow: "hidden", border: "1.5px solid #EBEBEB", boxShadow: "0 4px 20px rgba(0,0,0,0.06)", transition: "transform 0.2s, box-shadow 0.2s" }}
      onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 10px 36px rgba(0,0,0,0.10)"; }}
      onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.06)"; }}>

      {/* Topo colorido */}
      <div style={{ height: 5, background: `linear-gradient(90deg,${style.color},${style.accent})` }} />

      {/* Capa do encarte — link para o encarte no tiendeo */}
      {flyer.coverUrl && (
        <a href={flyer.flyerUrl || "#"} target="_blank" rel="noreferrer"
          style={{ display: "block", position: "relative", height: 160, overflow: "hidden", background: "#f0f0f0", textDecoration: "none" }}>
          <img src={flyer.coverUrl} alt={`Encarte ${flyer.name}`}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", transition: "transform 0.3s" }}
            onMouseEnter={e => e.target.style.transform = "scale(1.04)"}
            onMouseLeave={e => e.target.style.transform = ""}
            onError={e => e.target.style.display = "none"} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(transparent 40%, rgba(0,0,0,0.58))" }} />
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ color: "#fff", fontFamily: "'Outfit',sans-serif", fontWeight: 700, fontSize: 13, textShadow: "0 1px 4px rgba(0,0,0,0.5)" }}>
              {flyer.validUntil ? `Válido até ${flyer.validUntil}` : "Ver encarte"}
            </div>
            <div style={{ background: "rgba(255,255,255,0.18)", backdropFilter: "blur(4px)", border: "1px solid rgba(255,255,255,0.35)", color: "#fff", fontSize: 10, padding: "3px 9px", borderRadius: 20, fontFamily: "'JetBrains Mono',monospace" }}>
              abrir ↗
            </div>
          </div>
        </a>
      )}

      {/* Header */}
      <div style={{ padding: "12px 15px 10px", display: "flex", alignItems: "center", gap: 11, borderBottom: "1px solid #F5F5F5" }}>
        <a href={flyer.flyerUrl || "#"} target="_blank" rel="noreferrer" style={{ textDecoration: "none", flexShrink: 0 }}>
          <div style={{ width: 42, height: 42, borderRadius: 11, background: `linear-gradient(135deg,${style.color},${style.accent})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, boxShadow: `0 3px 10px ${style.color}44` }}>
            {style.emoji}
          </div>
        </a>
        <div style={{ flex: 1, minWidth: 0 }}>
          <a href={flyer.flyerUrl || "#"} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
            <div style={{ fontFamily: "'Outfit',sans-serif", fontWeight: 800, fontSize: 15, color: "#111" }}>{flyer.name}</div>
          </a>
          <div style={{ fontSize: 10, color: "#aaa", fontFamily: "'JetBrains Mono',monospace", marginTop: 1 }}>
            {flyer.scrapedAt ? `atualizado ${new Date(flyer.scrapedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "—"}
            {flyer.error && <span style={{ color: "#E53935", marginLeft: 6 }}>⚠ erro na coleta</span>}
          </div>
        </div>
        <a href={flyer.flyerUrl || "#"} target="_blank" rel="noreferrer"
          style={{ padding: "5px 11px", borderRadius: 8, border: `1.5px solid ${style.color}`, color: style.color, fontSize: 11, textDecoration: "none", fontFamily: "'Outfit',sans-serif", fontWeight: 700, whiteSpace: "nowrap", transition: "all 0.18s" }}
          onMouseEnter={e => { e.currentTarget.style.background = style.color; e.currentTarget.style.color = "#fff"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = style.color; }}>
          Encarte ↗
        </a>
      </div>

      {/* Lista de produtos com imagem e link */}
      <div style={{ padding: "10px 15px" }}>
        {products.length === 0 ? (
          <div style={{ textAlign: "center", padding: "20px 0", color: "#ccc", fontSize: 12, fontFamily: "'JetBrains Mono',monospace" }}>
            {flyer.error ? "Erro ao coletar — aguardando próxima atualização" : "Nenhum produto extraído"}
          </div>
        ) : (
          <>
            <div style={{ fontSize: 10, color: "#aaa", fontFamily: "'JetBrains Mono',monospace", marginBottom: 8 }}>
              {products.length} produtos · clique para ver no site
            </div>
            {shown.map((p, i) => (
              <a key={i}
                href={p.productUrl || flyer.flyerUrl || "#"}
                target="_blank" rel="noreferrer"
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 5px", borderBottom: i < shown.length - 1 ? "1px solid #F5F5F5" : "none", textDecoration: "none", borderRadius: 8, transition: "background 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.background = "#F8F8FA"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                <ProductImg src={p.imageUrl} name={p.name} size={40} radius={8} />
                <span style={{ fontFamily: "'Outfit',sans-serif", fontSize: 12, color: "#333", flex: 1, lineHeight: 1.3 }}>{p.name}</span>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: 13, color: style.color }}>{fmt(p.price)}</div>
                  <div style={{ fontSize: 9, color: "#ccc" }}>ver ↗</div>
                </div>
              </a>
            ))}
            {products.length > 5 && (
              <button onClick={() => setOpen(o => !o)}
                style={{ marginTop: 8, width: "100%", padding: "9px", border: `1.5px solid ${style.color}`, borderRadius: 9, background: "transparent", color: style.color, fontFamily: "'Outfit',sans-serif", fontWeight: 700, fontSize: 12, cursor: "pointer", transition: "all 0.18s" }}
                onMouseEnter={e => { e.currentTarget.style.background = style.color; e.currentTarget.style.color = "#fff"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = style.color; }}>
                {open ? `▲ Recolher` : `▼ Ver todos os ${products.length} produtos`}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Anel de contagem regressiva ──────────────────────────────────────────────
function Ring({ m }) {
  const r = 20, c = 2 * Math.PI * r;
  return (
    <svg width={52} height={52} style={{ transform: "rotate(-90deg)", flexShrink: 0 }}>
      <circle cx={26} cy={26} r={r} fill="none" stroke="#1a1a2e" strokeWidth={4} />
      <circle cx={26} cy={26} r={r} fill="none" stroke="#00E676" strokeWidth={4}
        strokeDasharray={c} strokeDashoffset={c * (1 - m / 30)}
        strokeLinecap="round" style={{ transition: "stroke-dashoffset 1s linear" }} />
      <text x={26} y={26} textAnchor="middle" dominantBaseline="middle"
        style={{ transform: "rotate(90deg)", transformOrigin: "26px 26px", fill: "#fff", fontSize: 9, fontFamily: "monospace", fontWeight: 700 }}>
        {m}m
      </text>
    </svg>
  );
}

// ─── App principal ────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("flyers");
  const [flyers, setFlyers] = useState([]);           // dados da API
  const [updatedAt, setUpdatedAt] = useState(null);
  const [apiError, setApiError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Todos");
  const [aiHint, setAiHint] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const aiRef = useRef(null);

  // ── Busca dados da API ────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setApiError(false);
    try {
      const res = await fetch(`${API}/api/flyers`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      // Mescla cor/emoji de MARKET_STYLE com dados da API
      const enriched = (data.flyers || []).map(f => ({
        ...f,
        ...(MARKET_STYLE[f.id] || {}),
      }));
      setFlyers(enriched);
      setUpdatedAt(data.updatedAt);
    } catch {
      setApiError(true);
    }
    setLoading(false);
  }, []);

  // Busca inicial + cron 30min
  useEffect(() => {
    fetchData();
    const tick = setInterval(() => {
      setCountdown(p => {
        if (p <= 1) { fetchData(); return 30; }
        return p - 1;
      });
    }, 60000);
    return () => clearInterval(tick);
  }, [fetchData]);

  // ── Índice de comparação de preços ────────────────────────────────────────
  const allProducts = (() => {
    const map = {};
    flyers.forEach(f => {
      (f.products || []).forEach(p => {
        if (!p.price || !p.name) return;
        const key = p.name.toLowerCase().trim();
        if (!map[key]) map[key] = { name: p.name, category: p.category || "Geral", imageUrl: p.imageUrl, productUrl: p.productUrl, offers: [] };
        if (p.imageUrl && !map[key].imageUrl) map[key].imageUrl = p.imageUrl;
        map[key].offers.push({ marketId: f.id, market: f.name, color: f.color || "#333", emoji: f.emoji || "🏪", price: p.price, productUrl: p.productUrl || f.flyerUrl, flyerUrl: f.flyerUrl });
      });
    });
    return Object.values(map).map(p => {
      const sorted = [...p.offers].sort((a, b) => a.price - b.price);
      return { ...p, offers: sorted, lowestPrice: sorted[0].price, highestPrice: sorted.at(-1).price, savings: sorted.at(-1).price - sorted[0].price, bestMarket: sorted[0].market };
    }).sort((a, b) => a.name.localeCompare(b.name));
  })();

  const categories = ["Todos", ...new Set(allProducts.map(p => p.category))];

  const filtered = allProducts.filter(p =>
    (!query || p.name.toLowerCase().includes(query.toLowerCase()) || p.category.toLowerCase().includes(query.toLowerCase()))
    && (cat === "Todos" || p.category === cat)
  );

  // ── Sugestão IA ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!query || query.length < 3) { setAiHint(""); return; }
    clearTimeout(aiRef.current);
    aiRef.current = setTimeout(async () => {
      setAiLoading(true);
      try {
        const list = allProducts.slice(0, 20).map(p => `${p.name}: ${fmt(p.lowestPrice)} no ${p.bestMarket}`).join("; ");
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, messages: [{ role: "user", content: `Assistente de compras carioca. Busca: "${query}". Produtos disponíveis: ${list}. Responda em 1 frase curta indicando onde comprar mais barato entre Prezunic, Mundial, Guanabara e Supermarket.` }] })
        });
        const d = await res.json();
        setAiHint(d.content?.[0]?.text || "");
      } catch { setAiHint(""); }
      setAiLoading(false);
    }, 700);
  }, [query]);

  const lastUpdateStr = updatedAt
    ? new Date(updatedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div style={{ minHeight: "100vh", background: "#F1F2F6", fontFamily: "'Outfit',sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap');
        @keyframes fadeSlide{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
        @keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
        *{box-sizing:border-box;margin:0;padding:0}
        input:focus{outline:none}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:#444;border-radius:4px}
      `}</style>

      {/* ── Header ── */}
      <div style={{ background: "linear-gradient(135deg,#08081A,#0D1B3E)", boxShadow: "0 4px 30px rgba(0,0,0,0.35)" }}>
        <div style={{ maxWidth: 940, margin: "0 auto", padding: "0 18px" }}>

          {/* Top row */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 18, paddingBottom: 14 }}>
            <div>
              <div style={{ fontWeight: 900, fontSize: 23, color: "#fff", letterSpacing: -0.5 }}>
                🛒 MelhorPreço <span style={{ color: "#00E676", fontSize: 14, fontWeight: 600 }}>RJ</span>
              </div>
              <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#3A4060", marginTop: 2 }}>
                Prezunic · Mundial · Supermarket · Guanabara
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ textAlign: "right" }}>
                {apiError ? (
                  <div style={{ fontSize: 11, color: "#FF5252", fontFamily: "'JetBrains Mono',monospace" }}>
                    ⚠ API offline — rode o scraper
                  </div>
                ) : (
                  <div style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: loading ? "#FFB300" : "#00E676", animation: loading ? "pulse 1s infinite" : "none" }}>
                    {loading ? "⟳ coletando encartes..." : lastUpdateStr ? `✓ ${lastUpdateStr}` : "aguardando..."}
                  </div>
                )}
                <div style={{ fontSize: 10, color: "#3A4060", marginTop: 1 }}>próxima atualização em {countdown}min</div>
              </div>
              <Ring m={countdown} />
            </div>
          </div>

          {/* Pills dos mercados com link direto para o encarte */}
          <div style={{ display: "flex", gap: 7, paddingBottom: 14, overflowX: "auto" }}>
            {flyers.length > 0 ? flyers.map(f => (
              <a key={f.id} href={f.flyerUrl || "#"} target="_blank" rel="noreferrer"
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 11px", borderRadius: 20, background: `${f.color}1A`, border: `1.5px solid ${f.color}44`, flexShrink: 0, textDecoration: "none", transition: "all 0.18s" }}
                onMouseEnter={e => e.currentTarget.style.background = `${f.color}30`}
                onMouseLeave={e => e.currentTarget.style.background = `${f.color}1A`}>
                <span>{f.emoji}</span>
                <span style={{ fontFamily: "'Outfit',sans-serif", fontWeight: 600, fontSize: 11, color: f.accent || "#fff" }}>{f.name?.split(" ")[0]}</span>
                <span style={{ fontSize: 9, color: "#3A4060" }}>↗</span>
              </a>
            )) : (
              Object.values(MARKET_STYLE).map((s, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 11px", borderRadius: 20, background: `${s.color}1A`, border: `1.5px solid ${s.color}44`, flexShrink: 0, opacity: 0.5 }}>
                  <span>{s.emoji}</span>
                </div>
              ))
            )}
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", gap: 2 }}>
            {[{ id: "flyers", l: "📄  Encartes" }, { id: "search", l: "🔍  Buscar Preços" }].map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{ padding: "10px 22px", border: "none", background: tab === t.id ? "#F1F2F6" : "transparent", color: tab === t.id ? "#0D1B3E" : "#556", fontFamily: "'Outfit',sans-serif", fontWeight: tab === t.id ? 800 : 500, fontSize: 13, cursor: "pointer", borderRadius: "10px 10px 0 0", transition: "all 0.18s" }}>
                {t.l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div style={{ maxWidth: 940, margin: "0 auto", padding: "22px 18px 52px" }}>

        {/* Aviso de API offline */}
        {apiError && (
          <div style={{ marginBottom: 20, padding: "14px 18px", background: "#FFF3E0", border: "1.5px solid #FFCC80", borderRadius: 12, fontSize: 13, color: "#E65100", fontFamily: "'Outfit',sans-serif", lineHeight: 1.6 }}>
            <strong>⚠ Backend não encontrado em {API}</strong><br />
            Para os dados reais funcionarem, rode o scraper:<br />
            <code style={{ background: "#FFE0B2", padding: "2px 7px", borderRadius: 5, fontSize: 12 }}>
              npm install puppeteer-extra puppeteer-extra-plugin-stealth node-cron express cors fs-extra
            </code><br />
            <code style={{ background: "#FFE0B2", padding: "2px 7px", borderRadius: 5, fontSize: 12 }}>
              node scraper-tiendeo.js
            </code>
          </div>
        )}

        {/* ── ENCARTES ── */}
        {tab === "flyers" && (
          <div style={{ animation: "fadeSlide 0.25s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div>
                <h2 style={{ fontWeight: 900, fontSize: 20, color: "#111" }}>Encartes em Tempo Real</h2>
                <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#999", marginTop: 3 }}>
                  Coletado do tiendeo.com.br · imagens e links diretos · atualiza a cada 30min
                </p>
              </div>
              <button onClick={fetchData} disabled={loading}
                style={{ padding: "9px 16px", background: loading ? "#eee" : "#0D1B3E", color: loading ? "#aaa" : "#fff", border: "none", borderRadius: 10, fontFamily: "'Outfit',sans-serif", fontWeight: 700, fontSize: 12, cursor: loading ? "not-allowed" : "pointer", boxShadow: loading ? "none" : "0 4px 14px rgba(13,27,62,0.3)", transition: "all 0.18s" }}>
                {loading ? "⟳ Buscando..." : "↻ Atualizar"}
              </button>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 20 }}>
              {[
                { icon: "🏪", label: "Mercados", val: flyers.length || "—" },
                { icon: "🏷️", label: "Produtos totais", val: flyers.reduce((s, f) => s + (f.products?.length || 0), 0) || "—" },
                { icon: "💰", label: "Comparados", val: allProducts.filter(p => p.offers.length > 1).length || "—" },
                { icon: "⏱️", label: "Próx. coleta", val: `${countdown}m` },
              ].map(s => (
                <div key={s.label} style={{ background: "#fff", borderRadius: 12, padding: "12px 8px", border: "1.5px solid #EBEBEB", textAlign: "center" }}>
                  <div style={{ fontSize: 18 }}>{s.icon}</div>
                  <div style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: 18, color: "#111", marginTop: 3 }}>{s.val}</div>
                  <div style={{ fontSize: 10, color: "#aaa", marginTop: 1 }}>{s.label}</div>
                </div>
              ))}
            </div>

            {loading && flyers.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px", color: "#bbb" }}>
                <div style={{ fontSize: 40, animation: "pulse 1s infinite" }}>⟳</div>
                <div style={{ marginTop: 14, fontFamily: "'Outfit',sans-serif", fontSize: 14 }}>Coletando encartes do tiendeo.com.br...</div>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(400px,1fr))", gap: 18 }}>
                {flyers.map(f => <FlyerCard key={f.id} flyer={f} />)}
              </div>
            )}
          </div>
        )}

        {/* ── BUSCA ── */}
        {tab === "search" && (
          <div style={{ animation: "fadeSlide 0.25s ease" }}>
            <div style={{ position: "relative", marginBottom: 12 }}>
              <div style={{ position: "absolute", left: 15, top: "50%", transform: "translateY(-50%)", fontSize: 17, pointerEvents: "none" }}>
                {aiLoading ? <span style={{ animation: "pulse 0.8s infinite", display: "inline-block" }}>🤖</span> : "🔍"}
              </div>
              <input type="text" placeholder="Buscar produto nos 4 mercados... ex: arroz, frango, cerveja"
                value={query} onChange={e => setQuery(e.target.value)}
                style={{ width: "100%", padding: "14px 40px 14px 46px", border: "2px solid #E0E0E0", borderRadius: 13, fontSize: 14, fontFamily: "'Outfit',sans-serif", background: "#fff", boxShadow: "0 4px 20px rgba(0,0,0,0.06)", transition: "border 0.18s" }}
                onFocus={e => e.target.style.border = "2px solid #0D1B3E"}
                onBlur={e => e.target.style.border = "2px solid #E0E0E0"} />
              {query && <button onClick={() => setQuery("")} style={{ position: "absolute", right: 13, top: "50%", transform: "translateY(-50%)", border: "none", background: "#eee", borderRadius: "50%", width: 24, height: 24, cursor: "pointer", fontSize: 11, color: "#888" }}>✕</button>}
            </div>

            {aiHint && (
              <div style={{ padding: "10px 14px", marginBottom: 12, background: "linear-gradient(135deg,#E8F5E9,#F1FFF5)", border: "1.5px solid #81C784", borderRadius: 11, fontSize: 13, color: "#1B5E20", animation: "fadeSlide 0.2s ease" }}>
                🤖 {aiHint}
              </div>
            )}

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
              {categories.map(c => (
                <button key={c} onClick={() => setCat(c)}
                  style={{ padding: "5px 12px", borderRadius: 20, border: cat === c ? "2px solid #0D1B3E" : "1.5px solid #DDD", background: cat === c ? "#0D1B3E" : "#fff", color: cat === c ? "#fff" : "#555", fontFamily: "'Outfit',sans-serif", fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 0.15s" }}>
                  {c}
                </button>
              ))}
            </div>

            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#999", marginBottom: 10 }}>
              {filtered.length} produto{filtered.length !== 1 ? "s" : ""}{query ? ` para "${query}"` : ""} · clique para ver comparativo com links diretos
            </div>

            {filtered.length === 0 ? (
              <div style={{ textAlign: "center", padding: "50px 20px", color: "#bbb" }}>
                <div style={{ fontSize: 42, marginBottom: 12 }}>🔍</div>
                <div style={{ fontFamily: "'Outfit',sans-serif", fontSize: 15, fontWeight: 600 }}>
                  {allProducts.length === 0 ? "Aguardando dados do scraper..." : "Nenhum produto encontrado"}
                </div>
                {allProducts.length === 0 && <div style={{ fontSize: 12, marginTop: 6, color: "#ccc" }}>Rode o <code>scraper-tiendeo.js</code> para carregar os produtos</div>}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {filtered.map((p, i) => <ProductCard key={p.name} product={p} index={i} />)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
