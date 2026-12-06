import 'dotenv/config';
import crypto from 'node:crypto';
import { db, initDatabase, logActivity } from './db.ts';
import { hashPassword } from './auth.ts';
import { getPointSettings, nextQrToken } from './helpers.ts';
import {
  calculateEarnedPoints,
  generateMemberCode,
  generateRedemptionCode,
  generateTransactionCode,
} from '../src/shared/loyalty.ts';

function isoDaysAgo(daysAgo: number, hour = 12): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

export interface DemoSeedOptions {
  ownerPassword?: string;
  staffPassword?: string;
  memberPassword?: string;
  includeAccounts?: boolean;
}

export interface CreatedDemoAccount {
  role: 'owner' | 'admin' | 'kasir' | 'customer';
  name: string;
  phone: string;
  email: string | null;
  memberCode?: string;
  password: string;
}

export function seedDemoDataset(options: DemoSeedOptions = {}) {
  initDatabase();

  const existingMemberCount = (db.prepare('SELECT COUNT(*) AS cnt FROM members').get() as { cnt: number }).cnt;
  const existingTxCount = (db.prepare('SELECT COUNT(*) AS cnt FROM transactions').get() as { cnt: number }).cnt;

  if (existingMemberCount >= 5 && existingTxCount >= 10) {
    return { skipped: true, reason: 'Data demo sudah tersedia di database.' };
  }

  const ownerPw = options.ownerPassword || crypto.randomBytes(6).toString('base64url');
  const staffPw = options.staffPassword || crypto.randomBytes(6).toString('base64url');
  const memberPw = options.memberPassword || crypto.randomBytes(6).toString('base64url');
  const includeAccounts = options.includeAccounts !== false;
  const createdAccounts: CreatedDemoAccount[] = [];

  const products = db.prepare('SELECT id, product_name, price FROM products ORDER BY id ASC').all() as Array<{
    id: number;
    product_name: string;
    price: number;
  }>;
  const rewards = db.prepare('SELECT id, reward_name, required_points FROM rewards ORDER BY id ASC').all() as Array<{
    id: number;
    reward_name: string;
    required_points: number;
  }>;
  const pointRule = getPointSettings();

  db.exec('BEGIN IMMEDIATE');
  try {
    let ownerId: number;
    let adminId: number;
    let kasirId: number;

    const existingOwner = db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").get() as { id: number } | undefined;
    if (existingOwner) {
      ownerId = existingOwner.id;
    } else if (includeAccounts) {
      const info = db
        .prepare(
          `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
           VALUES (?, ?, ?, ?, 'owner', 'active', ?)`,
        )
        .run("H. Ahmad Wekker's", 'owner@wekkers.id', '081111222333', hashPassword(ownerPw), isoDaysAgo(120, 9));
      ownerId = Number(info.lastInsertRowid);
      createdAccounts.push({
        role: 'owner',
        name: "H. Ahmad Wekker's",
        phone: '081111222333',
        email: 'owner@wekkers.id',
        password: ownerPw,
      });
    } else {
      throw new Error('Akun Owner belum aktif.');
    }

    const existingAdmin = db.prepare("SELECT id FROM users WHERE phone = '081222333444'").get() as { id: number } | undefined;
    if (existingAdmin) {
      adminId = existingAdmin.id;
    } else {
      const info = db
        .prepare(
          `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
           VALUES (?, ?, ?, ?, 'admin', 'active', ?)`,
        )
        .run('Rina Kusuma', 'admin@wekkers.id', '081222333444', hashPassword(staffPw), isoDaysAgo(110, 9));
      adminId = Number(info.lastInsertRowid);
      createdAccounts.push({
        role: 'admin',
        name: 'Rina Kusuma',
        phone: '081222333444',
        email: 'admin@wekkers.id',
        password: staffPw,
      });
    }

    const existingKasir = db.prepare("SELECT id FROM users WHERE phone = '081333444555'").get() as { id: number } | undefined;
    if (existingKasir) {
      kasirId = existingKasir.id;
    } else {
      const info = db
        .prepare(
          `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
           VALUES (?, ?, ?, ?, 'kasir', 'active', ?)`,
        )
        .run('Bagus Pratama', 'kasir@wekkers.id', '081333444555', hashPassword(staffPw), isoDaysAgo(105, 9));
      kasirId = Number(info.lastInsertRowid);
      createdAccounts.push({
        role: 'kasir',
        name: 'Bagus Pratama',
        phone: '081333444555',
        email: 'kasir@wekkers.id',
        password: staffPw,
      });
    }

    const demoMembers = [
      {
        name: 'Siti Aminah',
        phone: '081234567890',
        email: 'siti@contoh.id',
        gender: 'Perempuan',
        birthDate: '1995-04-12',
        address: 'Jl. Pemuda No. 18, Kec. Pemalang',
        joinDaysAgo: 95,
      },
      {
        name: 'Budi Santoso',
        phone: '081234567891',
        email: 'budi@contoh.id',
        gender: 'Laki-laki',
        birthDate: '1990-08-21',
        address: 'Perum Taman Asri, Kec. Taman, Pemalang',
        joinDaysAgo: 88,
      },
      {
        name: 'Dewi Lestari',
        phone: '081234567892',
        email: 'dewi@contoh.id',
        gender: 'Perempuan',
        birthDate: '1998-01-30',
        address: 'Jl. Gatot Subroto, Bojongbata, Pemalang',
        joinDaysAgo: 45,
      },
      {
        name: 'Agus Setiawan',
        phone: '081234567893',
        email: null,
        gender: 'Laki-laki',
        birthDate: '1988-11-05',
        address: 'Kec. Comal, Kab. Pemalang',
        joinDaysAgo: 40,
      },
      {
        name: 'Nadia Putri',
        phone: '081234567894',
        email: 'nadia@contoh.id',
        gender: 'Perempuan',
        birthDate: '2001-06-14',
        address: 'Kel. Pelutan, Kec. Pemalang',
        joinDaysAgo: 6,
      },
      {
        name: 'Rizky Ramadhan',
        phone: '081234567895',
        email: null,
        gender: 'Laki-laki',
        birthDate: '1999-03-19',
        address: 'Kec. Petarukan, Kab. Pemalang',
        joinDaysAgo: 1,
      },
      {
        name: 'Hendra Wijaya',
        phone: '081234567896',
        email: 'hendra@contoh.id',
        gender: 'Laki-laki',
        birthDate: '1985-09-09',
        address: 'Jl. A. Yani, Pemalang',
        joinDaysAgo: 110,
      },
      {
        name: 'Kartika Sari',
        phone: '081234567897',
        email: 'kartika@contoh.id',
        gender: 'Perempuan',
        birthDate: '1993-12-02',
        address: 'Kantor Pelayanan Pemalang, Jl. Sudirman',
        joinDaysAgo: 100,
      },
    ];

    const memberIds: number[] = [];
    let maxMemberId = (db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM members').get() as { max_id: number }).max_id;

    for (const m of demoMembers) {
      const existingM = db.prepare('SELECT id FROM members WHERE phone = ?').get(m.phone) as { id: number } | undefined;
      if (existingM) {
        memberIds.push(existingM.id);
        continue;
      }

      const joinIso = isoDaysAgo(m.joinDaysAgo, 10);
      const year = new Date(joinIso).getFullYear();
      const userInfo = db
        .prepare(
          `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
           VALUES (?, ?, ?, ?, 'customer', 'active', ?)`,
        )
        .run(m.name, m.email, m.phone, hashPassword(memberPw), joinIso);
      const uid = Number(userInfo.lastInsertRowid);

      maxMemberId += 1;
      const memberCode = generateMemberCode(year, maxMemberId);
      const mInfo = db
        .prepare(
          `INSERT INTO members (member_code, user_id, full_name, phone, email, gender, birth_date, address, join_date, member_status, qr_token, points_balance)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0)`,
        )
        .run(memberCode, uid, m.name, m.phone, m.email, m.gender, m.birthDate, m.address, joinIso, nextQrToken());
      memberIds.push(Number(mInfo.lastInsertRowid));
      createdAccounts.push({
        role: 'customer',
        name: m.name,
        phone: m.phone,
        email: m.email,
        memberCode,
        password: memberPw,
      });
    }

    // Helper for point balance tracking
    const memberBalances = new Map<number, number>();
    for (const id of memberIds) {
      const row = db.prepare('SELECT points_balance FROM members WHERE id = ?').get(id) as { points_balance: number };
      memberBalances.set(id, row.points_balance);
    }

    // 18 historical + recent transactions across 4 months
    const txBlueprints: Array<{
      memberIdx: number;
      daysAgo: number;
      hour: number;
      cashierIdx: 'owner' | 'admin' | 'kasir';
      payment: 'Tunai' | 'QRIS' | 'Transfer';
      discount: number;
      lines: Array<{ prodIdx: number; qty: number }>;
      notes: string;
    }> = [
      { memberIdx: 7, daysAgo: 92, hour: 12, cashierIdx: 'owner', payment: 'Transfer', discount: 0, lines: [{ prodIdx: 0, qty: 4 }, { prodIdx: 7, qty: 4 }], notes: 'Lunch Box Rapat Kantor' },
      { memberIdx: 0, daysAgo: 88, hour: 13, cashierIdx: 'kasir', payment: 'Tunai', discount: 0, lines: [{ prodIdx: 0, qty: 2 }, { prodIdx: 4, qty: 1 }], notes: 'Makan siang keluarga' },
      { memberIdx: 6, daysAgo: 82, hour: 18, cashierIdx: 'kasir', payment: 'Tunai', discount: 0, lines: [{ prodIdx: 1, qty: 2 }, { prodIdx: 7, qty: 2 }], notes: 'Dine-in malam' },
      { memberIdx: 1, daysAgo: 76, hour: 12, cashierIdx: 'admin', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 3, qty: 1 }, { prodIdx: 5, qty: 2 }], notes: 'Paket keluarga akhir pekan' },
      { memberIdx: 7, daysAgo: 68, hour: 11, cashierIdx: 'kasir', payment: 'Transfer', discount: 10000, lines: [{ prodIdx: 0, qty: 5 }], notes: 'Pesanan Lunch Box Instansi' },
      { memberIdx: 0, daysAgo: 60, hour: 19, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 2, qty: 2 }], notes: 'Bawa pulang' },
      { memberIdx: 1, daysAgo: 53, hour: 13, cashierIdx: 'kasir', payment: 'Tunai', discount: 0, lines: [{ prodIdx: 0, qty: 3 }, { prodIdx: 6, qty: 2 }], notes: 'Makan di tempat' },
      { memberIdx: 7, daysAgo: 44, hour: 12, cashierIdx: 'admin', payment: 'Transfer', discount: 0, lines: [{ prodIdx: 3, qty: 1 }, { prodIdx: 4, qty: 2 }], notes: 'Acara arisan kantor' },
      { memberIdx: 2, daysAgo: 38, hour: 17, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 2, qty: 2 }, { prodIdx: 7, qty: 1 }], notes: 'Dine-in sore' },
      { memberIdx: 0, daysAgo: 31, hour: 12, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 3, qty: 1 }], notes: 'Paket keluarga Jumat' },
      { memberIdx: 1, daysAgo: 25, hour: 14, cashierIdx: 'kasir', payment: 'Tunai', discount: 0, lines: [{ prodIdx: 0, qty: 2 }, { prodIdx: 5, qty: 1 }], notes: 'Lunch Box' },
      { memberIdx: 3, daysAgo: 21, hour: 18, cashierIdx: 'kasir', payment: 'Tunai', discount: 0, lines: [{ prodIdx: 1, qty: 2 }, { prodIdx: 4, qty: 1 }], notes: 'Makan malam' },
      { memberIdx: 7, daysAgo: 16, hour: 11, cashierIdx: 'owner', payment: 'Transfer', discount: 15000, lines: [{ prodIdx: 0, qty: 6 }], notes: 'Pesanan rapat dinas' },
      { memberIdx: 0, daysAgo: 12, hour: 13, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 2, qty: 3 }], notes: 'Lunch Box keluarga' },
      { memberIdx: 2, daysAgo: 8, hour: 19, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 0, qty: 2 }, { prodIdx: 7, qty: 2 }], notes: 'Dine-in malam' },
      { memberIdx: 1, daysAgo: 5, hour: 12, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 0, qty: 2 }, { prodIdx: 4, qty: 1 }], notes: 'Lunch Box siang' },
      { memberIdx: 4, daysAgo: 4, hour: 15, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 2, qty: 2 }], notes: 'Transaksi pertama member baru' },
      { memberIdx: 0, daysAgo: 1, hour: 13, cashierIdx: 'kasir', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 0, qty: 3 }, { prodIdx: 5, qty: 2 }], notes: 'Pesanan rutin akhir pekan' },
      { memberIdx: 2, daysAgo: 0, hour: 11, cashierIdx: 'kasir', payment: 'Tunai', discount: 0, lines: [{ prodIdx: 0, qty: 2 }, { prodIdx: 7, qty: 1 }], notes: 'Makan siang hari ini' },
      { memberIdx: 3, daysAgo: 0, hour: 12, cashierIdx: 'admin', payment: 'QRIS', discount: 0, lines: [{ prodIdx: 3, qty: 1 }], notes: 'Paket keluarga hari ini' },
    ];

    let maxTxId = (db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM transactions').get() as { max_id: number }).max_id;

    for (const bp of txBlueprints) {
      const mId = memberIds[bp.memberIdx];
      const txIso = isoDaysAgo(bp.daysAgo, bp.hour);
      const cashierId = bp.cashierIdx === 'owner' ? ownerId : bp.cashierIdx === 'admin' ? adminId : kasirId;
      const cashierName = bp.cashierIdx === 'owner' ? "H. Ahmad Wekker's" : bp.cashierIdx === 'admin' ? 'Rina Kusuma' : 'Bagus Pratama';

      const lineRecords = bp.lines.map((l) => {
        const prod = products[l.prodIdx % products.length];
        return {
          productId: prod.id,
          productName: prod.product_name,
          quantity: l.qty,
          unitPrice: prod.price,
          subtotal: l.qty * prod.price,
        };
      });
      const subtotal = lineRecords.reduce((sum, l) => sum + l.subtotal, 0);
      const discount = Math.min(bp.discount, subtotal);
      const total = subtotal - discount;
      const points = calculateEarnedPoints({ subtotal, discount, status: 'completed' }, pointRule);

      maxTxId += 1;
      const txCode = generateTransactionCode(txIso, maxTxId);

      const txInfo = db
        .prepare(
          `INSERT INTO transactions
            (transaction_code, member_id, cashier_id, cashier_name, transaction_date, subtotal, discount, total, payment_method, status, notes, points_awarded, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?)`,
        )
        .run(txCode, mId, cashierId, cashierName, txIso, subtotal, discount, total, bp.payment, bp.notes, points, txIso, txIso);
      const txId = Number(txInfo.lastInsertRowid);

      const insertItem = db.prepare(
        `INSERT INTO transaction_items (transaction_id, product_id, product_name, quantity, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
      );
      for (const line of lineRecords) {
        insertItem.run(txId, line.productId, line.productName, line.quantity, line.unitPrice, line.subtotal);
      }

      if (points > 0) {
        const nextBal = (memberBalances.get(mId) || 0) + points;
        memberBalances.set(mId, nextBal);
        db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(nextBal, mId);
        db.prepare(
          `INSERT INTO point_history (member_id, transaction_id, point_type, points, balance_after, description, created_at, created_by)
           VALUES (?, ?, 'earn', ?, ?, ?, ?, ?)`,
        ).run(mId, txId, points, nextBal, `Poin transaksi ${txCode}`, txIso, cashierName);
      }
    }

    // Seed 3 reward redemptions (2 completed/used, 1 pending for verification)
    if (rewards.length >= 2) {
      const mSiti = memberIds[0];
      const mKartika = memberIds[7];
      const mBudi = memberIds[1];

      const rwTea = rewards[0]; // 2 pts
      const rwTahu = rewards[1]; // 4 pts

      // 1. Siti redeemed Es Teh (used)
      if ((memberBalances.get(mSiti) || 0) >= rwTea.required_points) {
        const bal = (memberBalances.get(mSiti) || 0) - rwTea.required_points;
        memberBalances.set(mSiti, bal);
        const rCode = generateRedemptionCode(1, 'A1B2');
        const rIso = isoDaysAgo(10, 14);
        const rInfo = db
          .prepare(
            `INSERT INTO redemptions (member_id, reward_id, reward_name, redemption_code, points_used, redemption_status, created_at, verified_by, verified_at, notes)
             VALUES (?, ?, ?, ?, ?, 'used', ?, ?, ?, ?)`,
          )
          .run(mSiti, rwTea.id, rwTea.reward_name, rCode, rwTea.required_points, rIso, 'Bagus Pratama', rIso, 'Ditukar di kasir');
        db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(bal, mSiti);
        db.prepare('UPDATE rewards SET redeemed_count = redeemed_count + 1 WHERE id = ?').run(rwTea.id);
        db.prepare(
          `INSERT INTO point_history (member_id, redemption_id, point_type, points, balance_after, description, created_at, created_by)
           VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?)`,
        ).run(mSiti, Number(rInfo.lastInsertRowid), -rwTea.required_points, bal, `Penukaran ${rwTea.reward_name} (${rCode})`, rIso, 'Bagus Pratama');
      }

      // 2. Kartika redeemed Tahu & Tempe (approved)
      if ((memberBalances.get(mKartika) || 0) >= rwTahu.required_points) {
        const bal = (memberBalances.get(mKartika) || 0) - rwTahu.required_points;
        memberBalances.set(mKartika, bal);
        const rCode = generateRedemptionCode(2, 'C3D4');
        const rIso = isoDaysAgo(3, 12);
        const rInfo = db
          .prepare(
            `INSERT INTO redemptions (member_id, reward_id, reward_name, redemption_code, points_used, redemption_status, created_at, verified_by, verified_at, notes)
             VALUES (?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?)`,
          )
          .run(mKartika, rwTahu.id, rwTahu.reward_name, rCode, rwTahu.required_points, rIso, 'Rina Kusuma', rIso, 'Voucher siap dipakai');
        db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(bal, mKartika);
        db.prepare('UPDATE rewards SET redeemed_count = redeemed_count + 1 WHERE id = ?').run(rwTahu.id);
        db.prepare(
          `INSERT INTO point_history (member_id, redemption_id, point_type, points, balance_after, description, created_at, created_by)
           VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?)`,
        ).run(mKartika, Number(rInfo.lastInsertRowid), -rwTahu.required_points, bal, `Penukaran ${rwTahu.reward_name} (${rCode})`, rIso, 'Rina Kusuma');
      }

      // 3. Budi has 1 pending redemption waiting for verification!
      if ((memberBalances.get(mBudi) || 0) >= rwTea.required_points) {
        const rCode = generateRedemptionCode(3, 'E5F6');
        const rIso = isoDaysAgo(0, 10);
        db.prepare(
          `INSERT INTO redemptions (member_id, reward_id, reward_name, redemption_code, points_used, redemption_status, created_at, notes)
           VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
        ).run(mBudi, rwTea.id, rwTea.reward_name, rCode, rwTea.required_points, rIso, 'Pengajuan via portal member');
      }
    }

    logActivity(
      ownerId,
      "H. Ahmad Wekker's",
      'owner',
      'Inisialisasi Data Demo',
      'Data simulasi Wekker’s (8 member, 20 transaksi, poin, dan penukaran reward) berhasil dimuat.',
    );
    db.exec('COMMIT');

    return {
      skipped: false,
      membersCreated: demoMembers.length,
      transactionsCreated: txBlueprints.length,
      createdAccounts,
    };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }
}

// Allow CLI execution: npx tsx server/seedDemo.ts
if (import.meta.url === `file://${process.argv[1]}`) {
  const result = seedDemoDataset({
    ownerPassword: process.env.DEMO_OWNER_PW,
    staffPassword: process.env.DEMO_STAFF_PW,
    memberPassword: process.env.DEMO_MEMBER_PW,
    includeAccounts: true,
  });
  console.log('Seed demo result:', result);
}
