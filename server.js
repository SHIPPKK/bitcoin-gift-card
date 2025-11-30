// ================================================================
// Bitcoin Gift Card Generator - Main Server
// Offline BIP39 Seed Generator with bech32 addresses
// ================================================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const path = require('path');

// Bitcoin libraries
const bip39 = require('bip39');
const bitcoin = require('bitcoinjs-lib');
const bip32 = require('bip32');
const QRCode = require('qrcode');

// Database
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;

// ================================================================
// DATABASE SETUP
// ================================================================

const db = new sqlite3.Database(process.env.DATABASE_PATH || './wallets.db', (err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('✓ Connected to SQLite database');
});

// Initialize database schema
db.run(`
  CREATE TABLE IF NOT EXISTS wallets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    address TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    redeemed BOOLEAN DEFAULT 0,
    redeemed_at INTEGER,
    network TEXT DEFAULT 'mainnet'
  )
`, (err) => {
  if (err) {
    console.error('Error creating table:', err);
  } else {
    console.log('✓ Database table ready');
  }
});

// Create index for faster token lookups
db.run(`CREATE INDEX IF NOT EXISTS idx_token_hash ON wallets(token_hash)`, () => {
  console.log('✓ Database index created');
});

// ================================================================
// MIDDLEWARE
// ================================================================

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"]
    }
  }
}));

// CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging
app.use(morgan('combined'));

// Static files
app.use(express.static('public'));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Rate limiting
const generateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // max 10 cards per 15 minutes
  message: 'Příliš mnoho pokusů. Zkuste to později. / Too many requests, try again later.',
  standardHeaders: true,
  legacyHeaders: false
});

const redeemLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 20,
  message: 'Příliš mnoho pokusů o vyzvednutí. / Too many redeem attempts.'
});

// ================================================================
// BITCOIN WALLET GENERATION FUNCTIONS
// ================================================================

/**
 * Generate a new Bitcoin wallet with BIP39 seed and bech32 address
 * @returns {Object} wallet data
 */
function generateWallet() {
  // 1. Generate 24-word mnemonic (256 bits of entropy)
  const mnemonic = bip39.generateMnemonic(256);
  
  // 2. Convert mnemonic to seed
  const seed = bip39.mnemonicToSeedSync(mnemonic);
  
  // 3. Network (mainnet or testnet)
  const network = process.env.BITCOIN_NETWORK === 'testnet' 
    ? bitcoin.networks.testnet 
    : bitcoin.networks.bitcoin;
  
  // 4. Create HD wallet root
  const root = bip32.fromSeed(seed, network);
  
  // 5. Derive first address using BIP-84 path (native SegWit)
  // m/84'/0'/0'/0/0 for mainnet
  // m/84'/1'/0'/0/0 for testnet
  const coinType = network === bitcoin.networks.testnet ? "1" : "0";
  const path = `m/84'/${coinType}'/0'/0/0`;
  const child = root.derivePath(path);
  
  // 6. Generate bech32 address (P2WPKH)
  const { address } = bitcoin.payments.p2wpkh({
    pubkey: child.publicKey,
    network: network
  });
  
  // 7. Split mnemonic into array for easier display
  const mnemonicWords = mnemonic.split(' ');
  
  return {
    mnemonic,
    mnemonicWords,
    address,
    derivationPath: path,
    network: network === bitcoin.networks.testnet ? 'testnet' : 'mainnet'
  };
}

/**
 * Generate secure pairing token
 * @returns {string} hex token
 */
function generateToken() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Hash token for database storage
 * @param {string} token 
 * @returns {string} sha256 hash
 */
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate QR code as Data URL
 * @param {string} data 
 * @returns {Promise<string>} base64 data URL
 */
async function generateQRCode(data) {
  try {
    return await QRCode.toDataURL(data, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      margin: 1,
      width: 300
    });
  } catch (err) {
    console.error('QR Code generation error:', err);
    throw err;
  }
}

// ================================================================
// ROUTES
// ================================================================

/**
 * Homepage
 */
app.get('/', (req, res) => {
  res.render('index', {
    brandName: process.env.BRAND_NAME || 'Bitcoin Gift Card',
    network: process.env.BITCOIN_NETWORK || 'mainnet'
  });
});

/**
 * Generate new gift card
 */
app.get('/generate-gift', generateLimiter, async (req, res) => {
  try {
    console.log('[GENERATE] Creating new gift card...');
    
    // 1. Generate wallet
    const wallet = generateWallet();
    console.log(`[GENERATE] Address: ${wallet.address}`);
    
    // 2. Generate pairing token
    const token = generateToken();
    const tokenHash = hashToken(token);
    console.log(`[GENERATE] Token hash: ${tokenHash.substring(0, 16)}...`);
    
    // 3. Generate QR codes
    const addressQRCode = await generateQRCode(`bitcoin:${wallet.address}`);
    const redeemURL = `${process.env.APP_URL || 'http://localhost:3000'}/redeem/${token}`;
    const tokenQRCode = await generateQRCode(redeemURL);
    
    // 4. Store in database (only hash, not the token!)
    const timestamp = Date.now();
    
    db.run(
      'INSERT INTO wallets (address, token_hash, created_at, network) VALUES (?, ?, ?, ?)',
      [wallet.address, tokenHash, timestamp, wallet.network],
      function(err) {
        if (err) {
          console.error('[GENERATE] Database error:', err);
          return res.status(500).send('Chyba při ukládání do databáze / Database error');
        }
        
        console.log(`[GENERATE] ✓ Card saved with ID: ${this.lastID}`);
        
        // 5. Render gift card HTML
        res.render('gift-card', {
          mnemonic: wallet.mnemonicWords,
          address: wallet.address,
          addressQRCode,
          token,
          tokenQRCode,
          redeemURL,
          createdDate: new Date(timestamp).toLocaleDateString('cs-CZ'),
          network: wallet.network,
          brandName: process.env.BRAND_NAME || 'Bitcoin Gift Card',
          warningMessage: process.env.WARNING_MESSAGE || 'Uchovávejte seed v bezpečí!'
        });
      }
    );
    
  } catch (error) {
    console.error('[GENERATE] Error:', error);
    res.status(500).send('Chyba při generování karty / Card generation error');
  }
});

/**
 * Redeem gift card - get info
 */
app.get('/redeem/:token', redeemLimiter, (req, res) => {
  const token = req.params.token;
  const tokenHash = hashToken(token);
  
  console.log(`[REDEEM] Looking up token: ${tokenHash.substring(0, 16)}...`);
  
  db.get(
    'SELECT address, created_at, redeemed, redeemed_at, network FROM wallets WHERE token_hash = ?',
    [tokenHash],
    (err, row) => {
      if (err) {
        console.error('[REDEEM] Database error:', err);
        return res.status(500).send('Database error');
      }
      
      if (!row) {
        console.log('[REDEEM] Token not found');
        return res.status(404).render('redeem-error', {
          message: 'Token nebyl nalezen / Token not found',
          brandName: process.env.BRAND_NAME || 'Bitcoin Gift Card'
        });
      }
      
      console.log(`[REDEEM] ✓ Found wallet: ${row.address}`);
      
      res.render('redeem', {
        address: row.address,
        createdDate: new Date(row.created_at).toLocaleDateString('cs-CZ'),
        redeemed: row.redeemed,
        redeemedDate: row.redeemed_at ? new Date(row.redeemed_at).toLocaleDateString('cs-CZ') : null,
        network: row.network,
        brandName: process.env.BRAND_NAME || 'Bitcoin Gift Card'
      });
    }
  );
});

/**
 * Mark card as redeemed (optional endpoint)
 */
app.post('/redeem/:token/mark-redeemed', redeemLimiter, (req, res) => {
  const token = req.params.token;
  const tokenHash = hashToken(token);
  
  db.run(
    'UPDATE wallets SET redeemed = 1, redeemed_at = ? WHERE token_hash = ? AND redeemed = 0',
    [Date.now(), tokenHash],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Token not found or already redeemed' });
      }
      
      res.json({ success: true, message: 'Card marked as redeemed' });
    }
  );
});

/**
 * API: Get wallet info (JSON)
 */
app.get('/api/wallet/:token', redeemLimiter, (req, res) => {
  const token = req.params.token;
  const tokenHash = hashToken(token);
  
  db.get(
    'SELECT address, created_at, redeemed, network FROM wallets WHERE token_hash = ?',
    [tokenHash],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!row) {
        return res.status(404).json({ error: 'Token not found' });
      }
      
      res.json({
        address: row.address,
        created_at: row.created_at,
        redeemed: Boolean(row.redeemed),
        network: row.network
      });
    }
  );
});

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    network: process.env.BITCOIN_NETWORK || 'mainnet'
  });
});

/**
 * Stats (for admin/monitoring)
 */
app.get('/stats', (req, res) => {
  db.all(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN redeemed = 1 THEN 1 ELSE 0 END) as redeemed,
      network
    FROM wallets
    GROUP BY network
  `, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    res.json({ stats: rows });
  });
});

// ================================================================
// ERROR HANDLERS
// ================================================================

// 404
app.use((req, res) => {
  res.status(404).render('error', {
    code: 404,
    message: 'Stránka nenalezena / Page not found',
    brandName: process.env.BRAND_NAME || 'Bitcoin Gift Card'
  });
});

// 500
app.use((err, req, res, next) => {
  console.error('Global error:', err);
  res.status(500).render('error', {
    code: 500,
    message: 'Interní chyba serveru / Internal server error',
    brandName: process.env.BRAND_NAME || 'Bitcoin Gift Card'
  });
});

// ================================================================
// SERVER START
// ================================================================

const server = app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║           🎁 Bitcoin Gift Card Generator 🎁                   ║
║                   Offline BIP39 Wallet                        ║
║                                                               ║
╠═══════════════════════════════════════════════════════════════╣
║                                                               ║
║  Status: RUNNING                                              ║
║  Port: ${PORT.toString().padEnd(57)}║
║  Network: ${(process.env.BITCOIN_NETWORK || 'mainnet').padEnd(53)}║
║  Database: ${(process.env.DATABASE_PATH || './wallets.db').padEnd(51)}║
║                                                               ║
║  Endpoints:                                                   ║
║  • GET  /                    - Homepage                       ║
║  • GET  /generate-gift       - Generate new card              ║
║  • GET  /redeem/:token       - Redeem card                    ║
║  • GET  /api/wallet/:token   - Get wallet info (JSON)         ║
║  • GET  /stats               - Statistics                     ║
║                                                               ║
║  🔒 Security:                                                 ║
║  ✓ Seed never stored (only shown once)                        ║
║  ✓ Token hashed (SHA-256)                                     ║
║  ✓ Rate limiting enabled                                      ║
║  ✓ Helmet security headers                                    ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM: Closing server...');
  server.close(() => {
    db.close(() => {
      console.log('Database closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT: Closing server...');
  server.close(() => {
    db.close(() => {
      console.log('Database closed');
      process.exit(0);
    });
  });
});

module.exports = app;