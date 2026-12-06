import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const isVercel = Boolean(process.env.VERCEL);
const DATA_DIR = isVercel ? path.join('/tmp', 'wekkers-data') : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'wekkers.db');
export const db = new DatabaseSync(DB_PATH);

try {
  db.exec('PRAGMA journal_mode = WAL;');
} catch {
  // Fallback safely if filesystem does not support WAL
}
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'admin', 'kasir', 'customer')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_code TEXT NOT NULL UNIQUE,
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT UNIQUE,
      gender TEXT,
      birth_date TEXT,
      address TEXT,
      join_date TEXT NOT NULL,
      member_status TEXT NOT NULL DEFAULT 'active' CHECK(member_status IN ('active', 'inactive')),
      qr_token TEXT NOT NULL UNIQUE,
      points_balance INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL,
      image TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_code TEXT NOT NULL UNIQUE,
      member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      cashier_id INTEGER NOT NULL REFERENCES users(id),
      cashier_name TEXT NOT NULL,
      transaction_date TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      discount INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('Tunai', 'Transfer', 'QRIS', 'Lainnya')),
      status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed', 'cancelled')),
      notes TEXT,
      cancel_reason TEXT,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      subtotal INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS point_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      minimum_purchase INTEGER NOT NULL DEFAULT 25000,
      point_base_amount INTEGER NOT NULL DEFAULT 25000,
      point_value INTEGER NOT NULL DEFAULT 1,
      max_points_per_tx INTEGER NOT NULL DEFAULT 100,
      calculation_rule TEXT NOT NULL DEFAULT 'after_discount' CHECK(calculation_rule IN ('after_discount', 'before_discount')),
      active_status INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS point_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      transaction_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
      redemption_id INTEGER,
      point_type TEXT NOT NULL CHECK(point_type IN ('earn', 'redeem', 'adjust', 'revoke')),
      points INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      created_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reward_name TEXT NOT NULL,
      reward_type TEXT NOT NULL,
      description TEXT NOT NULL,
      terms TEXT NOT NULL,
      image TEXT NOT NULL,
      required_points INTEGER NOT NULL,
      quota INTEGER NOT NULL,
      redeemed_count INTEGER NOT NULL DEFAULT 0,
      valid_until TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      reward_id INTEGER NOT NULL REFERENCES rewards(id) ON DELETE CASCADE,
      reward_name TEXT NOT NULL,
      redemption_code TEXT NOT NULL UNIQUE,
      points_used INTEGER NOT NULL,
      redemption_status TEXT NOT NULL DEFAULT 'pending' CHECK(redemption_status IN ('pending', 'approved', 'used', 'rejected')),
      created_at TEXT NOT NULL,
      verified_by TEXT,
      verified_at TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      terms TEXT NOT NULL,
      image TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published', 'draft')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      activity TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      setting_key TEXT NOT NULL UNIQUE,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();

  // Seed default point_settings if missing
  const pointSettingsExists = db.prepare('SELECT id FROM point_settings WHERE id = 1').get();
  if (!pointSettingsExists) {
    db.prepare(`
      INSERT INTO point_settings (id, minimum_purchase, point_base_amount, point_value, max_points_per_tx, calculation_rule, active_status, updated_at)
      VALUES (1, 25000, 25000, 1, 100, 'after_discount', 1, ?)
    `).run(now);
  }

  // Seed default business settings if missing
  const defaultSettings: Record<string, string> = {
    businessName: "Special Ayam Kremes Rempah Wekker's",
    brandName: "Wekker's Lunch Box",
    tagline: 'Ayamnya Lembut Rempahnya Melimpah!',
    establishedYear: '2017',
    address: 'Jl. Jend. Sudirman, Pemalang, Jawa Tengah',
    city: 'Pemalang, Jawa Tengah',
    whatsapp: '0812-2800-2017',
    instagram: '@wekkers.pemalang',
    openHours: 'Setiap Hari · 09.00 – 21.00 WIB',
    newMemberDays: '30',
    activeDays: '60',
    loyalMinTransactions: '5',
    loyalMinSpend: '250000',
    settings_pin_hash:
      'd6387fce93e3d54cb9ac6339c8ada779:391eb5b23fcb85bc63ac8817dc514ab03adf2b625bfa695376c3a99d353554acc0bd92329b094cb2cf81e405fd1a8a6b908ff9b58dea20cc1a97d1b2f3362829',
    admin_pin_hash:
      'efbbf386d3edc881ceacd90d71e88433:6cf2469bb4087c56d1985fd1311f17997567f933e7de6ba4a371d0d0f5e6b3b1d26f0187e3ad9daea78870101aba3adc0d63409dd148430a441e708a9b7b760c',
  };

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)
  `);
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v, now);
  }

  // Seed authentic menu catalog once if products table is empty
  const productCount = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number };
  if (productCount.cnt === 0) {
    const seedProducts = [
      {
        name: 'Paket Lunch Box Ayam Kremes Rempah Komplit',
        category: 'Lunch Box',
        price: 28000,
        image: '/src/assets/images/menu_lunch_box_1796481168151.jpg',
      },
      {
        name: 'Ayam Kremes Rempah Dada / Paha Spesial',
        category: 'Menu Utama',
        price: 22000,
        image: '/src/assets/images/hero_ayam_kremes_1796481170086.jpg',
      },
      {
        name: 'Paket Hemat Wekker’s (Nasi + Ayam + Es Teh)',
        category: 'Lunch Box',
        price: 32000,
        image: '/src/assets/images/menu_lunch_box_1796481168151.jpg',
      },
      {
        name: 'Paket Keluarga Ayam Kremes 1 Ekor Utuh',
        category: 'Paket Rame-Rame',
        price: 98000,
        image: '/src/assets/images/promo_family_feast_1796481170154.jpg',
      },
      {
        name: 'Tahu & Tempe Kremes Rempah',
        category: 'Pelengkap',
        price: 10000,
        image: '/src/assets/images/menu_sambal_drink_1796481168003.jpg',
      },
      {
        name: 'Extra Kremesan Rempah Renyah (Cup)',
        category: 'Pelengkap',
        price: 7000,
        image: '/src/assets/images/hero_ayam_kremes_1796481170086.jpg',
      },
      {
        name: 'Sambal Bawang / Sambal Terasi Spesial',
        category: 'Pelengkap',
        price: 5000,
        image: '/src/assets/images/menu_sambal_drink_1796481168003.jpg',
      },
      {
        name: 'Es Teh Manis Segar / Jeruk Hangat',
        category: 'Minuman',
        price: 6000,
        image: '/src/assets/images/menu_sambal_drink_1796481168003.jpg',
      },
    ];
    const insertProduct = db.prepare(`
      INSERT INTO products (product_name, category, price, image, status, created_at)
      VALUES (?, ?, ?, ?, 'active', ?)
    `);
    for (const p of seedProducts) {
      insertProduct.run(p.name, p.category, p.price, p.image, now);
    }
  }

  // Seed rewards catalog once if rewards table is empty
  const rewardCount = db.prepare('SELECT COUNT(*) as cnt FROM rewards').get() as { cnt: number };
  if (rewardCount.cnt === 0) {
    const seedRewards = [
      {
        name: 'Gratis Es Teh Manis Segar',
        type: 'Gratis Menu',
        desc: 'Tukarkan poin Anda untuk 1 gelas Es Teh Manis dingin atau hangat di outlet Wekker’s Pemalang.',
        terms: 'Berlaku untuk makan di tempat maupun bawa pulang. 1 voucher per transaksi.',
        image: '/src/assets/images/menu_sambal_drink_1796481168003.jpg',
        points: 2,
        quota: 200,
        validUntil: '2027-12-31',
      },
      {
        name: 'Gratis Tahu & Tempe Kremes',
        type: 'Gratis Menu',
        desc: 'Nikmati seporsi Tahu & Tempe Kremes Rempah renyah gratis untuk menemani santapan Anda.',
        terms: 'Tunjukkan kode penukaran kepada kasir sebelum pembayaran.',
        image: '/src/assets/images/menu_sambal_drink_1796481168003.jpg',
        points: 4,
        quota: 150,
        validUntil: '2027-12-31',
      },
      {
        name: 'Potongan Belanja Rp 15.000',
        type: 'Voucher Belanja',
        desc: 'Voucher potongan langsung Rp 15.000 untuk seluruh menu Special Ayam Kremes Rempah.',
        terms: 'Minimal transaksi Rp 45.000. Tidak dapat digabungkan dengan promo paket lain.',
        image: '/src/assets/images/hero_ayam_kremes_1796481170086.jpg',
        points: 8,
        quota: 100,
        validUntil: '2027-12-31',
      },
      {
        name: 'Gratis 1 Paket Lunch Box Komplit',
        type: 'Hadiah Loyalitas',
        desc: 'Paket Lunch Box Ayam Kremes Rempah Komplit lengkap dengan nasi, sambal, dan lalapan.',
        terms: 'Berlaku di seluruh jam operasional Wekker’s Pemalang setelah verifikasi kasir.',
        image: '/src/assets/images/menu_lunch_box_1796481168151.jpg',
        points: 15,
        quota: 75,
        validUntil: '2027-12-31',
      },
    ];
    const insertReward = db.prepare(`
      INSERT INTO rewards (reward_name, reward_type, description, terms, image, required_points, quota, redeemed_count, valid_until, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'active', ?)
    `);
    for (const r of seedRewards) {
      insertReward.run(r.name, r.type, r.desc, r.terms, r.image, r.points, r.quota, r.validUntil, now);
    }
  }

  // Seed active promotions once if promotions table is empty
  const promoCount = db.prepare('SELECT COUNT(*) as cnt FROM promotions').get() as { cnt: number };
  if (promoCount.cnt === 0) {
    const seedPromos = [
      {
        title: 'Ekstra Sambal & Kremesan untuk Member Baru',
        category: 'Diskon Khusus Member',
        desc: 'Tunjukkan Kartu Member Digital Wekker’s pada transaksi pertama Anda di Pemalang untuk mendapatkan ekstra kremesan rempah hangat gratis.',
        terms: 'Berlaku untuk member terdaftar yang menunjukkan QR Code di kasir.',
        image: '/src/assets/images/hero_ayam_kremes_1796481170086.jpg',
        start: '2026-01-01',
        end: '2027-12-31',
      },
      {
        title: 'Paket Rame-Rame Keluarga Hemat 15%',
        category: 'Promo Menu',
        desc: 'Pesan Paket Keluarga 1 Ekor Ayam Kremes Rempah lebih hemat dengan kartu member resmi Wekker’s Lunch Box.',
        terms: 'Berlaku setiap hari Jumat, Sabtu, dan Minggu untuk makan di tempat atau pesan antar langsung.',
        image: '/src/assets/images/promo_family_feast_1796481170154.jpg',
        start: '2026-01-01',
        end: '2027-12-31',
      },
      {
        title: 'Setiap Belanja Rp 25.000 Dapat 1 Poin Loyalitas',
        category: 'Program Loyalitas',
        desc: 'Kumpulkan poin otomatis dari setiap transaksi Lunch Box maupun makan di tempat, lalu tukarkan dengan menu gratis dan voucher belanja.',
        terms: 'Berlaku kelipatan nominal sesuai kebijakan poin aktif di Wekker’s Membership System.',
        image: '/src/assets/images/menu_lunch_box_1796481168151.jpg',
        start: '2026-01-01',
        end: '2027-12-31',
      },
    ];
    const insertPromo = db.prepare(`
      INSERT INTO promotions (title, category, description, terms, image, start_date, end_date, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?)
    `);
    for (const pr of seedPromos) {
      insertPromo.run(pr.title, pr.category, pr.desc, pr.terms, pr.image, pr.start, pr.end, now);
    }
  }
}

export function logActivity(userId: number | null, userName: string, userRole: string, activity: string, description: string) {
  db.prepare(`
    INSERT INTO activity_logs (user_id, user_name, user_role, activity, description, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, userName, userRole, activity, description, new Date().toISOString());
}
