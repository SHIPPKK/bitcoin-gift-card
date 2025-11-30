# 🚀 Bitcoin Gift Card Generator - Deployment Guide

## 📋 Quick Start (5 minut)

### Lokální spuštění

```bash
# 1. Clone nebo vytvoř složku
mkdir bitcoin-gift-card
cd bitcoin-gift-card

# 2. Zkopíruj všechny soubory z /outputs/bitcoin-gift-card/

# 3. Instalace
npm install

# 4. Konfigurace
cp .env.example .env
nano .env  # Uprav PORT, BRAND_NAME, atd.

# 5. Spuštění
npm start
```

✅ **Otevři:** http://localhost:3000

---

## 🌐 Produkční Nasazení

### Option 1: Vercel (NEJJEDNODUŠŠÍ)

```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Login
vercel login

# 3. Deploy
vercel

# 4. Environment variables v Vercel Dashboard:
# - BITCOIN_NETWORK=mainnet
# - APP_URL=https://your-app.vercel.app
# - TOKEN_SECRET=[random string]
```

⚠️ **POZOR:** Vercel je serverless - SQLite DB se vymaže při každém deployi!  
**Řešení:** Použijte PostgreSQL nebo external DB.

---

### Option 2: VPS (DigitalOcean, Hetzner, atd.)

```bash
# Na serveru (Ubuntu 22.04):

# 1. Update systému
sudo apt update && sudo apt upgrade -y

# 2. Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# 3. Clone projekt
git clone <your-repo>
cd bitcoin-gift-card

# 4. Install dependencies
npm install --production

# 5. Konfigurace
cp .env.example .env
nano .env
# Nastav:
# - PORT=3000
# - NODE_ENV=production
# - BITCOIN_NETWORK=mainnet
# - APP_URL=https://your-domain.com

# 6. Install PM2 (process manager)
sudo npm install -g pm2

# 7. Start aplikace
pm2 start server.js --name bitcoin-gift-card

# 8. Auto-start při restartu serveru
pm2 startup
pm2 save

# 9. Nginx reverse proxy (optional ale doporučeno)
sudo apt install nginx
sudo nano /etc/nginx/sites-available/bitcoin-gift-card
```

**Nginx konfigurace:**

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# Aktivovat site
sudo ln -s /etc/nginx/sites-available/bitcoin-gift-card /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# 10. SSL certifikát (Let's Encrypt)
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com

# 11. Firewall
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS
sudo ufw enable
```

✅ **Hotovo!** Aplikace běží na: https://your-domain.com

---

### Option 3: Docker

```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy app
COPY . .

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start
CMD ["node", "server.js"]
```

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - BITCOIN_NETWORK=mainnet
      - APP_URL=https://your-domain.com
      - TOKEN_SECRET=${TOKEN_SECRET}
    volumes:
      - ./wallets.db:/app/wallets.db
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

```bash
# Spuštění
docker-compose up -d

# Logy
docker-compose logs -f

# Restart
docker-compose restart

# Stop
docker-compose down
```

---

## 🔒 Produkční Security Checklist

```
[ ] HTTPS enabled (SSL certifikát)
[ ] BITCOIN_NETWORK=mainnet v .env
[ ] TOKEN_SECRET změněno na silný random string
[ ] .env není v git (ověřte .gitignore)
[ ] Rate limiting je aktivní
[ ] Firewall nakonfigurován (pouze 80,443,22)
[ ] PM2 nebo jiný process manager
[ ] Pravidelné zálohy databáze
[ ] Monitoring (uptime, logy)
[ ] Error tracking (Sentry optional)
[ ] Testováno na testnetu PŘED spuštěním mainnetu
[ ] Seed phrase NIKDY není v logách
[ ] Nginx/Cloudflare před aplikací
[ ] Fail2ban pro SSH
[ ] Automatické security updates
```

---

## 📊 Monitoring

### PM2 Dashboard

```bash
# Zobrazit běžící procesy
pm2 list

# Logy
pm2 logs bitcoin-gift-card

# Metriky
pm2 monit

# Restart
pm2 restart bitcoin-gift-card

# Stop
pm2 stop bitcoin-gift-card
```

### Databáze Backup

```bash
# Ruční záloha
sqlite3 wallets.db ".backup wallets_backup_$(date +%Y%m%d).db"

# Automatická záloha (cron)
crontab -e

# Přidej řádek (denně ve 3:00 AM):
0 3 * * * cd /path/to/bitcoin-gift-card && sqlite3 wallets.db ".backup backups/wallets_$(date +\%Y\%m\%d).db"
```

### Health Checks

```bash
# UptimeRobot (zdarma)
# Monitor URL: https://your-domain.com/health
# Interval: 5 minutes
# Alert: Email při downtime

# Nebo použij curl v cron:
*/5 * * * * curl -f https://your-domain.com/health || echo "App down!" | mail -s "Alert" your@email.com
```

---

## 🔧 Maintenance

### Update aplikace

```bash
# 1. Pull latest změny
git pull origin main

# 2. Install dependencies
npm install

# 3. Restart
pm2 restart bitcoin-gift-card

# 4. Check logy
pm2 logs bitcoin-gift-card --lines 100
```

### Database migration

```bash
# Pokud je potřeba změnit schema:

# 1. Backup DB
sqlite3 wallets.db ".backup wallets_before_migration.db"

# 2. Run migration
sqlite3 wallets.db < migrations/001_add_column.sql

# 3. Verify
sqlite3 wallets.db ".schema"

# 4. Restart app
pm2 restart bitcoin-gift-card
```

### Rotate secrets

```bash
# Každých 90 dní změň TOKEN_SECRET

# 1. Vygeneruj nový secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Uprav .env
nano .env
# TOKEN_SECRET=new_random_string

# 3. Restart
pm2 restart bitcoin-gift-card

# ⚠️ POZOR: Staré tokeny přestanou fungovat!
# Řešení: Podpora obou secrets po přechodnou dobu
```

---

## 🐛 Troubleshooting

### Aplikace neběží

```bash
# Check PM2 status
pm2 status

# Check logs
pm2 logs bitcoin-gift-card --err

# Check port
sudo netstat -tlnp | grep 3000

# Check process
ps aux | grep node

# Restart
pm2 restart bitcoin-gift-card
```

### Databáze chyby

```bash
# Check DB permissions
ls -la wallets.db

# Fix permissions
chmod 644 wallets.db
chown $USER:$USER wallets.db

# Check DB integrity
sqlite3 wallets.db "PRAGMA integrity_check;"

# Rebuild from backup if corrupted
cp wallets_backup.db wallets.db
```

### SSL certifikát expiruje

```bash
# Certbot auto-renews, ale pokud ne:
sudo certbot renew

# Test renewal
sudo certbot renew --dry-run

# Force renew
sudo certbot renew --force-renewal
```

---

## 📈 Scaling

### Pro vysoký traffic:

```bash
# 1. Použij PostgreSQL místo SQLite
npm install pg
# Uprav server.js pro pg connection

# 2. Load balancer (Nginx)
# Běž více instancí na různých portech

# 3. Redis pro caching
npm install redis
# Cache QR kódy, rate limiting

# 4. CDN (Cloudflare)
# Pro statické assety

# 5. Horizontal scaling
# Více serverů za load balancerem
```

---

## 🎯 Best Practices

```
1. ✅ Vždy testuj na testnetu PŘED mainnetu
2. ✅ Pravidelné zálohy (denně)
3. ✅ Monitoring (uptime, errors, performance)
4. ✅ HTTPS only v produkci
5. ✅ Strong secrets (min. 32 bytes random)
6. ✅ Rate limiting (prevent abuse)
7. ✅ Firewall (only necessary ports)
8. ✅ Keep dependencies updated
9. ✅ Security headers (Helmet.js)
10. ✅ Audit logy pro debugging
```

---

## 📞 Support

**Produkční problémy?**

1. Check logy: `pm2 logs`
2. Check health: `curl http://localhost:3000/health`
3. Check DB: `sqlite3 wallets.db ".tables"`
4. Restart: `pm2 restart bitcoin-gift-card`

**Stále problém?**
- GitHub Issues
- Email: support@example.com

---

**🎉 Úspěšné nasazení!**

Vaše Bitcoin Gift Card Generator aplikace je nyní online a připravena generovat dárkové kartičky! 🎁₿

