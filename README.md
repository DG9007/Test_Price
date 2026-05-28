# 🛒 MelhorPreço RJ

> Comparador de encartes em tempo real dos principais supermercados do Rio de Janeiro.

![Badge](https://img.shields.io/badge/status-ativo-brightgreen)
![Badge](https://img.shields.io/badge/cidade-Rio%20de%20Janeiro-blue)
![Badge](https://img.shields.io/badge/atualiza-a%20cada%2030min-orange)

---

## 🏪 Supermercados

| | Mercado | Fonte |
|---|---|---|
| 🔴 | Prezunic | tiendeo.com.br |
| 🟠 | Supermercados Mundial | tiendeo.com.br |
| 🟢 | Supermercados Guanabara | tiendeo.com.br |
| 🔵 | Rede Supermarket | tiendeo.com.br |

---

## 🚀 Como rodar

### 1. Clone o repositório

```bash
git clone https://github.com/SEU_USUARIO/melhorpreco-rj.git
cd melhorpreco-rj
```

### 2. Instale as dependências

```bash
npm install puppeteer-extra puppeteer-extra-plugin-stealth node-cron express cors fs-extra
```

### 3. Rode o scraper

```bash
node scraper-tiendeo.js
```

O scraper vai:
- ✅ Acessar o tiendeo.com.br automaticamente
- ✅ Coletar os encartes dos 4 mercados
- ✅ Salvar os dados em `data/flyers.json`
- ✅ Repetir a cada **30 minutos**
- ✅ Subir uma API REST em `http://localhost:3001`

### 4. Abra o app

Importe o `supermarket-app.jsx` no [claude.ai](https://claude.ai) como artifact, ou integre em um projeto React.

---

## 🌐 API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/flyers` | Todos os encartes com produtos e links |
| `GET` | `/api/products?q=arroz` | Busca com comparativo de preços |
| `POST` | `/api/scrape` | Dispara coleta agora |
| `GET` | `/api/status` | Status do sistema |

---

## 📂 Estrutura

```
melhorpreco-rj/
├── scraper-tiendeo.js   # Scraper + API backend
├── supermarket-app.jsx  # Frontend React
├── .gitignore
├── README.md
└── data/                # Gerado automaticamente
    ├── flyers.json      # Dados coletados
    └── scraper.log      # Logs de execução
```

---

## ⚙️ Produção (opcional)

Para manter o scraper rodando 24/7:

```bash
npm install -g pm2
pm2 start scraper-tiendeo.js --name melhorpreco
pm2 save
pm2 startup
```

---

## 📄 Licença

MIT — use à vontade!
