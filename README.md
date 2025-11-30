# 🎁 Bitcoin Gift Card Generator

**Offline Bitcoin Wallet Generator** - vytváří tisknutelné dárkové kartičky s BIP39 seed phrase (24 slov) a bech32 Bitcoin adresou.

![License](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![Bitcoin](https://img.shields.io/badge/Bitcoin-BIP39%20%7C%20BIP84-orange)

---

## ✨ Vlastnosti

- ✅ **Offline generování** - seed phrase nikdy neopouští server
- ✅ **BIP39 standard** - 24 slov, kompatibilní se všemi peněženkami
- ✅ **Bech32 adresy** - native SegWit (bc1...) pro nižší poplatky
- ✅ **QR kódy** - pro snadné scanování
- ✅ **Tisknutelné kartičky** - krásný design s inline CSS
- ✅ **Párovací token** - pro ověření karty (ne pro přístup k BTC!)
- ✅ **Bezpečné** - seed není v DB, pouze hash tokenu
- ✅ **Rate limiting** - ochrana proti zneužití
- ✅ **Mainnet & Testnet** - podpora obou sítí

---

## 🚀 Quick Start

### Instalace

```bash
# 1. Clone repository
git clone <your-repo-url>
cd bitcoin-gift-card

# 2. Install dependencies
npm install

# 3. Setup environment
cp .env.example .env
# Edit .env with your settings

# 4. Start server
npm start
```

Server běží na: **http://localhost:3000**

---

## 📦 Požadavky

- **Node.js** >= 18.0.0
- **npm** >= 9.0.0

---

## 🛠️ Použití

### 1. Generování dárkové karty

```
GET http://localhost:3000/generate-gift
```

Vytvoří:
- Nový BIP39 seed (24 slov)
- Bitcoin bech32 adresu (P2WPKH)
- QR kódy (adresa + párovací token)
- Tiskovou HTML kartičku

### 2. Vyzvednutí dárku

```
GET http://localhost:3000/redeem/:token
```

Zobrazí:
- Bitcoin adresu
- Datum vytvoření
- Instrukce pro import
- Status (aktivní/použito)

### 3. API endpoint

```bash
# Get wallet info as JSON
GET /api/wallet/:token

# Response:
{
  "address": "bc1q...",
  "created_at": 1234567890,
  "redeemed": false,
  "network": "mainnet"
}
```

---

## 🔒 Bezpečnost

### ✅ Co DĚLÁME správně:

1. **Seed phrase nikdy neukládáme** - zobrazena pouze jednou na kartě
2. **Token hashujeme** - v DB pouze SHA-256 hash
3. **Rate limiting** - max 10 karet za 15 minut
4. **Security headers** - Helmet.js
5. **No KYC/fiat** - čistě offline generování

### ⚠️ Důležité bezpečnostní pokyny:

```
1. NIKDY neukládejte seed phrase digitálně (email, cloud, foto)
2. Vytiskněte kartičku IHNED nebo uložte jako PDF
3. Uchovávejte v bezpečném místě (trezor, sejf)
4. Kdo má seed, má přístup ke všem BTC!
5. V produkci použijte HTTPS
6. Rotujte TOKEN_SECRET pravidelně
7. Pro testování používejte testnet
```

---

## 📁 Struktura projektu

```
bitcoin-gift-card/
├── server.js              # Main Express server
├── package.json           # Dependencies
├── .env.example           # Environment template
├── wallets.db             # SQLite database (created automatically)
├── views/                 # EJS templates
│   ├── index.ejs          # Homepage
│   ├── gift-card.ejs      # Printable card
│   ├── redeem.ejs         # Redeem page
│   ├── error.ejs          # Error page
│   └── redeem-error.ejs   # Redeem error
└── README.md              # This file
```

---

## 🌐 API Endpoints

| Method | Endpoint | Popis |
|--------|----------|-------|
| GET | `/` | Homepage |
| GET | `/generate-gift` | Generuje novou kartu |
| GET | `/redeem/:token` | Zobrazí info o kartě |
| GET | `/api/wallet/:token` | JSON API - info o peněžence |
| POST | `/redeem/:token/mark-redeemed` | Označí jako použito |
| GET | `/stats` | Statistiky (počet karet) |
| GET | `/health` | Health check |

---

## ⚙️ Konfigurace (.env)

```bash
# Server
PORT=3000
NODE_ENV=production

# Bitcoin Network
BITCOIN_NETWORK=mainnet  # or 'testnet'

# Database
DATABASE_PATH=./wallets.db

# URLs
APP_URL=https://your-domain.com

# Branding
BRAND_NAME=Bitcoin Gift Card
WARNING_MESSAGE=Keep your seed safe!

# Security
TOKEN_SECRET=change_this_random_string
```

---

## 🧪 Testování

### Testnet mode

```bash
# In .env
BITCOIN_NETWORK=testnet
```

Generuje testnet adresy (tb1...) pro bezpečné testování.

### Manual test

```bash
# 1. Generate card
curl http://localhost:3000/generate-gift

# 2. Copy token from response

# 3. Redeem
curl http://localhost:3000/api/wallet/YOUR_TOKEN_HERE
```

---

## 💾 Databáze

SQLite databáze (`wallets.db`) obsahuje:

```sql
CREATE TABLE wallets (
  id INTEGER PRIMARY KEY,
  address TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  redeemed BOOLEAN DEFAULT 0,
  redeemed_at INTEGER,
  network TEXT DEFAULT 'mainnet'
);
```

**Co NENÍ uloženo:**
- ❌ Seed phrase (24 slov)
- ❌ Private keys
- ❌ Plaintext token

**Co JE uloženo:**
- ✅ Bitcoin adresa (veřejná)
- ✅ SHA-256 hash tokenu
- ✅ Timestamp
- ✅ Network type

---

## 📖 Technické detaily

### BIP Standards

- **BIP-39:** Mnemonic seed phrase (24 words = 256 bits entropy)
- **BIP-32:** HD Wallet derivation
- **BIP-84:** Native SegWit derivation path: `m/84'/0'/0'/0/0`

### Derivační cesta

```
Mainnet: m/84'/0'/0'/0/0
Testnet: m/84'/1'/0'/0/0
```

### Bitcoin Libraries

```javascript
const bip39 = require('bip39');           // Mnemonic generation
const bitcoin = require('bitcoinjs-lib'); // Address generation
const bip32 = require('bip32');           // HD derivation
const QRCode = require('qrcode');         // QR code generation
```

---

## 🎨 Tisk kartičky

Kartička obsahuje:

1. **QR kód Bitcoin adresy** - pro příjem BTC
2. **QR kód párovacího tokenu** - pro ověření
3. **24 slov seed phrase** - v 3 sloupcích
4. **Bitcoin adresu** - v plain textu
5. **Párovací token** - v plain textu
6. **Varování** - CZ + EN
7. **Instrukce** - jak importovat

### Print

```javascript
// V prohlížeči
window.print()  // nebo Ctrl+P

// Save as PDF
window.print() → Destination: "Save as PDF"
```

---

## 🔧 Development

```bash
# Development mode (auto-restart)
npm run dev

# Production mode
npm start

# Run tests (if implemented)
npm test
```

---

## 🐛 Troubleshooting

### Problém: "Database locked"

```bash
# Řešení: Zavřete všechny procesy používající DB
pkill -f "node server.js"
rm wallets.db  # Smaže DB (POZOR: ztráta dat!)
npm start
```

### Problém: "Cannot find module 'xyz'"

```bash
# Řešení: Přeinstalujte dependencies
rm -rf node_modules package-lock.json
npm install
```

### Problém: QR kódy se nezobrazují

```bash
# Řešení: Zkontrolujte, že qrcode je nainstalován
npm list qrcode
npm install qrcode
```

---

## 📜 License

MIT License - viz [LICENSE](LICENSE)

---

## ⚠️ Disclaimer

**DŮLEŽITÉ:**

- Tento software je poskytován "TAK JAK JE" bez záruk
- Autoři nenesou odpovědnost za ztrátu prostředků
- Vždy testujte na testnetu před použitím mainnetu
- Seed phrase je VAŠE odpovědnost
- Neukládáme ani nevracíme ztracené seeds
- Používejte na vlastní riziko

**BEZPEČNOSTNÍ DOPORUČENÍ:**

- Generujte karty na offline počítači
- Používejte HTTPS v produkci
- Pravidelně rotujte secrets
- Zálohujte databázi
- Monitorujte rate limiting logy

---

## 🤝 Contributing

Pull requesty jsou vítány!

1. Fork repozitář
2. Vytvořte feature branch
3. Commit změny
4. Push do branch
5. Vytvořte Pull Request

---

## 📞 Support

- **Issues:** [GitHub Issues](https://github.com/your-repo/issues)
- **Email:** support@example.com
- **Documentation:** Tento README

---

## 🙏 Credits

Postaveno s:
- [Node.js](https://nodejs.org/)
- [Express](https://expressjs.com/)
- [bitcoinjs-lib](https://github.com/bitcoinjs/bitcoinjs-lib)
- [bip39](https://github.com/bitcoinjs/bip39)
- [QRCode](https://github.com/soldair/node-qrcode)

---

## 📈 Roadmap

- [ ] Email notifications
- [ ] Bulk generation
- [ ] Custom designs
- [ ] Multi-language support
- [ ] Lightning Network support
- [ ] Backup/export features
- [ ] Admin dashboard
- [ ] Docker support

---

**Made with ❤️ for the Bitcoin community**

```
   ₿ Bitcoin Gift Card Generator ₿
   Offline | Secure | Open Source
```