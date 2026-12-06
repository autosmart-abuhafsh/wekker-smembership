import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { db, initDatabase, logActivity } from './server/db.ts';
import {
  clearSessionCookie,
  hashPassword,
  requireAdminUnlock,
  requireAuth,
  requireRole,
  requireSettingsUnlock,
  resolveOptionalAuthUser,
  setSessionCookie,
  signAdminUnlockToken,
  signSessionToken,
  signSettingsUnlockToken,
  verifyConstantTimeText,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  getBusinessSettings,
  getEnrichedMembers,
  getMemberByIdEnriched,
  getPointSettings,
  getTransactionsWithItems,
  nextQrToken,
  nextRandomSuffix,
} from './server/helpers.ts';
import { seedDemoDataset } from './server/seedDemo.ts';
import {
  calculateEarnedPoints,
  computeTransactionTotals,
  generateMemberCode,
  generateRedemptionCode,
  generateTransactionCode,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
  validateAppsScriptUrl,
} from './src/shared/loyalty.ts';
import type { AnalyticsSummary, AppsScriptConfig } from './src/types.ts';

initDatabase();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    runtime: process.env.VERCEL ? 'vercel' : 'node',
    node: process.version,
  });
});

function mapUser(u: {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  role: 'owner' | 'admin' | 'kasir' | 'customer';
  status: 'active' | 'inactive';
  created_at: string;
}) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    createdAt: u.created_at,
  };
}

// ---------- AUTH & BOOTSTRAP ----------

app.get('/api/auth/bootstrap-status', (_req, res) => {
  const owner = db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").get();
  const member = db.prepare('SELECT id FROM members LIMIT 1').get();
  const hasPasscodeEnv = Boolean(process.env.OWNER_BOOTSTRAP_PASSCODE?.trim());
  res.json({
    ownerClaimed: Boolean(owner),
    hasMembers: Boolean(member),
    hasPasscodeEnv,
  });
});

app.post('/api/auth/claim-owner', (req, res) => {
  const existingOwner = db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").get();
  if (existingOwner) {
    return res.status(403).json({ error: 'Akun Owner sudah diaktifkan sebelumnya.' });
  }

  const { name, phone, email, password, passcode } = req.body || {};
  const requiredPasscode = process.env.OWNER_BOOTSTRAP_PASSCODE?.trim();
  if (requiredPasscode) {
    const provided = String(passcode || '').trim();
    const a = Buffer.from(provided);
    const b = Buffer.from(requiredPasscode);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({ error: 'Passcode aktivasi Owner tidak sesuai.' });
    }
  }

  const cleanName = String(name || '').trim();
  const normalizedPhone = normalizeIndonesianPhone(String(phone || ''));
  const cleanEmail = email ? String(email).trim().toLowerCase() : null;
  const cleanPassword = String(password || '');

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Nama Owner minimal 2 karakter.' });
  }
  if (!isValidIndonesianPhone(normalizedPhone)) {
    return res.status(400).json({ error: 'Nomor WhatsApp Owner tidak valid (gunakan 08...).' });
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Format email tidak valid.' });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ error: 'Password minimal 6 karakter.' });
  }

  const dupPhone = db.prepare('SELECT id FROM users WHERE phone = ?').get(normalizedPhone);
  if (dupPhone) {
    return res.status(409).json({ error: 'Nomor WhatsApp sudah terdaftar.' });
  }
  if (cleanEmail) {
    const dupEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (dupEmail) {
      return res.status(409).json({ error: 'Email sudah terdaftar.' });
    }
  }

  const now = new Date().toISOString();
  const pwHash = hashPassword(cleanPassword);

  try {
    db.exec('BEGIN IMMEDIATE');
    const stillOwner = db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").get();
    if (stillOwner) {
      db.exec('ROLLBACK');
      return res.status(403).json({ error: 'Akun Owner sudah diaktifkan.' });
    }
    const info = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
         VALUES (?, ?, ?, ?, 'owner', 'active', ?)`,
      )
      .run(cleanName, cleanEmail, normalizedPhone, pwHash, now);
    const uid = Number(info.lastInsertRowid);
    logActivity(uid, cleanName, 'owner', 'Aktivasi Owner', `Akun Owner utama (${cleanName}) diaktifkan.`);
    db.exec('COMMIT');

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(uid) as any;
    const token = signSessionToken(uid, 'owner');
    setSessionCookie(req, res, token);
    return res.status(201).json({ user: mapUser(userRow), token });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal mengaktifkan akun Owner.' });
  }
});

app.post('/api/auth/register', (req, res) => {
  const { fullName, phone, email, gender, birthDate, address, password, confirmPassword, agreedPolicy } =
    req.body || {};

  const cleanName = String(fullName || '').trim();
  const normalizedPhone = normalizeIndonesianPhone(String(phone || ''));
  const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;
  const cleanGender = gender ? String(gender).trim() : null;
  const cleanBirthDate = birthDate ? String(birthDate).trim() : null;
  const cleanAddress = address ? String(address).trim() : null;
  const cleanPassword = String(password || '');

  if (cleanName.length < 2 || cleanName.length > 100) {
    return res.status(400).json({ error: 'Nama lengkap wajib diisi (2–100 karakter).' });
  }
  if (!isValidIndonesianPhone(normalizedPhone)) {
    return res.status(400).json({ error: 'Nomor WhatsApp tidak valid (contoh: 081234567890).' });
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Format email tidak valid.' });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ error: 'Password minimal 6 karakter.' });
  }
  if (confirmPassword !== undefined && cleanPassword !== String(confirmPassword)) {
    return res.status(400).json({ error: 'Konfirmasi password tidak cocok.' });
  }
  if (!agreedPolicy) {
    return res.status(400).json({ error: 'Anda harus menyetujui kebijakan privasi member Wekker’s.' });
  }

  const dupPhoneUser = db.prepare('SELECT id FROM users WHERE phone = ?').get(normalizedPhone);
  const dupPhoneMember = db.prepare('SELECT id FROM members WHERE phone = ?').get(normalizedPhone);
  if (dupPhoneUser || dupPhoneMember) {
    return res.status(409).json({ error: 'Nomor WhatsApp sudah terdaftar sebagai member.' });
  }
  if (cleanEmail) {
    const dupEmailUser = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    const dupEmailMember = db.prepare('SELECT id FROM members WHERE email = ?').get(cleanEmail);
    if (dupEmailUser || dupEmailMember) {
      return res.status(409).json({ error: 'Email sudah digunakan oleh akun lain.' });
    }
  }

  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const pwHash = hashPassword(cleanPassword);

  try {
    db.exec('BEGIN IMMEDIATE');
    const userInfo = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
         VALUES (?, ?, ?, ?, 'customer', 'active', ?)`,
      )
      .run(cleanName, cleanEmail, normalizedPhone, pwHash, now);
    const uid = Number(userInfo.lastInsertRowid);

    const countRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM members').get() as { max_id: number };
    const memberCode = generateMemberCode(year, countRow.max_id + 1);
    const qrToken = nextQrToken();

    const memberInfo = db
      .prepare(
        `INSERT INTO members (member_code, user_id, full_name, phone, email, gender, birth_date, address, join_date, member_status, qr_token, points_balance)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0)`,
      )
      .run(
        memberCode,
        uid,
        cleanName,
        normalizedPhone,
        cleanEmail,
        cleanGender,
        cleanBirthDate,
        cleanAddress,
        now,
        qrToken,
      );

    logActivity(
      uid,
      cleanName,
      'customer',
      'Registrasi Member',
      `Member baru mendaftar mandiri: ${cleanName} (${memberCode}).`,
    );
    db.exec('COMMIT');
    triggerAutoSyncIfEnabled(cleanName);

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(uid) as any;
    const member = getMemberByIdEnriched(Number(memberInfo.lastInsertRowid));
    const token = signSessionToken(uid, 'customer');
    setSessionCookie(req, res, token);
    return res.status(201).json({ user: mapUser(userRow), member, token });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal menyelesaikan pendaftaran member.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password, loginChannel } = req.body || {};
  const rawId = String(identifier || '').trim();
  const rawPw = String(password || '');
  const channel = loginChannel === 'member' || loginChannel === 'owner' ? loginChannel : undefined;

  if (!rawId || !rawPw) {
    return res.status(400).json({ error: 'Masukkan email / nomor WhatsApp dan password.' });
  }

  let userRow: any;
  if (rawId.includes('@')) {
    userRow = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(rawId.toLowerCase());
  } else {
    const normalizedPhone = normalizeIndonesianPhone(rawId);
    userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(normalizedPhone);
  }

  if (!userRow || !verifyPassword(rawPw, userRow.password_hash)) {
    return res.status(401).json({ error: 'Email/WhatsApp atau password salah.' });
  }
  if (userRow.status !== 'active') {
    return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan. Hubungi pengelola Wekker’s.' });
  }

  const isStaffAccount = userRow.role === 'owner' || userRow.role === 'admin' || userRow.role === 'kasir';
  if (channel === 'member' && isStaffAccount) {
    return res.status(403).json({
      error: 'Akun ini terdaftar sebagai Owner/Staf. Silakan masuk melalui portal Login Owner.',
    });
  }
  if (channel === 'owner' && !isStaffAccount) {
    return res.status(403).json({
      error: 'Akun ini terdaftar sebagai Member. Silakan masuk melalui portal Login Member.',
    });
  }

  logActivity(userRow.id, userRow.name, userRow.role, 'Login', `${userRow.name} (${userRow.role}) berhasil masuk.`);
  const token = signSessionToken(userRow.id, userRow.role);
  setSessionCookie(req, res, token);

  let member = null;
  if (userRow.role === 'customer') {
    const mRow = db.prepare('SELECT id FROM members WHERE user_id = ?').get(userRow.id) as { id: number } | undefined;
    if (mRow) member = getMemberByIdEnriched(mRow.id);
  }

  return res.json({ user: mapUser(userRow), member, token });
});

app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/session', (req: AuthenticatedRequest, res) => {
  const u = resolveOptionalAuthUser(req);
  if (!u) {
    return res.json({ authenticated: false, user: null, member: null });
  }
  let member = null;
  if (u.role === 'customer') {
    const mRow = db.prepare('SELECT id FROM members WHERE user_id = ?').get(u.id) as { id: number } | undefined;
    if (mRow) member = getMemberByIdEnriched(mRow.id);
  }
  return res.json({ authenticated: true, user: mapUser(u), member });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const u = req.authUser!;
  let member = null;
  if (u.role === 'customer') {
    const mRow = db.prepare('SELECT id FROM members WHERE user_id = ?').get(u.id) as { id: number } | undefined;
    if (mRow) member = getMemberByIdEnriched(mRow.id);
  }
  res.json({ user: mapUser(u), member });
});

// ---------- PUBLIC LANDING DATA ----------

app.get('/api/public/overview', (_req, res) => {
  const settings = getBusinessSettings();
  const pointSettings = getPointSettings();
  const products = db
    .prepare("SELECT * FROM products WHERE status = 'active' ORDER BY id ASC")
    .all()
    .map((p: any) => ({
      id: p.id,
      productName: p.product_name,
      category: p.category,
      price: p.price,
      image: p.image,
      status: p.status,
      createdAt: p.created_at,
    }));
  const promotions = db
    .prepare("SELECT * FROM promotions WHERE status = 'published' ORDER BY id DESC")
    .all()
    .map((pr: any) => ({
      id: pr.id,
      title: pr.title,
      category: pr.category,
      description: pr.description,
      terms: pr.terms,
      image: pr.image,
      startDate: pr.start_date,
      endDate: pr.end_date,
      status: pr.status,
    }));
  const rewards = db
    .prepare("SELECT * FROM rewards WHERE status = 'active' ORDER BY required_points ASC")
    .all()
    .map((r: any) => ({
      id: r.id,
      rewardName: r.reward_name,
      rewardType: r.reward_type,
      description: r.description,
      terms: r.terms,
      image: r.image,
      requiredPoints: r.required_points,
      quota: r.quota,
      redeemedCount: r.redeemed_count,
      validUntil: r.valid_until,
      status: r.status,
    }));

  res.json({ settings, pointSettings, products, promotions, rewards });
});

// ---------- CUSTOMER SELF-SERVICE ----------

app.get('/api/customer/dashboard', requireAuth, requireRole('customer'), (req: AuthenticatedRequest, res) => {
  const u = req.authUser!;
  const mRow = db.prepare('SELECT id FROM members WHERE user_id = ?').get(u.id) as { id: number } | undefined;
  if (!mRow) {
    return res.status(404).json({ error: 'Profil member tidak ditemukan.' });
  }
  const member = getMemberByIdEnriched(mRow.id)!;
  const transactions = getTransactionsWithItems({ memberId: member.id, limit: 100 });
  const pointHistory = db
    .prepare(
      `SELECT ph.*, t.transaction_code
       FROM point_history ph
       LEFT JOIN transactions t ON t.id = ph.transaction_id
       WHERE ph.member_id = ?
       ORDER BY ph.created_at DESC, ph.id DESC
       LIMIT 100`,
    )
    .all(member.id)
    .map((ph: any) => ({
      id: ph.id,
      memberId: ph.member_id,
      transactionId: ph.transaction_id,
      transactionCode: ph.transaction_code,
      redemptionId: ph.redemption_id,
      pointType: ph.point_type,
      points: ph.points,
      balanceAfter: ph.balance_after,
      description: ph.description,
      createdAt: ph.created_at,
      createdBy: ph.created_by,
    }));

  const rewards = db
    .prepare("SELECT * FROM rewards WHERE status = 'active' ORDER BY required_points ASC")
    .all()
    .map((r: any) => ({
      id: r.id,
      rewardName: r.reward_name,
      rewardType: r.reward_type,
      description: r.description,
      terms: r.terms,
      image: r.image,
      requiredPoints: r.required_points,
      quota: r.quota,
      redeemedCount: r.redeemed_count,
      validUntil: r.valid_until,
      status: r.status,
    }));

  const redemptions = db
    .prepare(
      `SELECT r.*, m.member_code, m.full_name AS member_name, m.phone AS member_phone
       FROM redemptions r
       JOIN members m ON m.id = r.member_id
       WHERE r.member_id = ?
       ORDER BY r.created_at DESC, r.id DESC`,
    )
    .all(member.id)
    .map((r: any) => ({
      id: r.id,
      memberId: r.member_id,
      memberCode: r.member_code,
      memberName: r.member_name,
      memberPhone: r.member_phone,
      rewardId: r.reward_id,
      rewardName: r.reward_name,
      redemptionCode: r.redemption_code,
      pointsUsed: r.points_used,
      redemptionStatus: r.redemption_status,
      createdAt: r.created_at,
      verifiedBy: r.verified_by,
      verifiedAt: r.verified_at,
      notes: r.notes,
    }));

  const promotions = db
    .prepare("SELECT * FROM promotions WHERE status = 'published' ORDER BY id DESC")
    .all()
    .map((pr: any) => ({
      id: pr.id,
      title: pr.title,
      category: pr.category,
      description: pr.description,
      terms: pr.terms,
      image: pr.image,
      startDate: pr.start_date,
      endDate: pr.end_date,
      status: pr.status,
    }));

  res.json({
    member,
    transactions,
    pointHistory,
    rewards,
    redemptions,
    promotions,
    pointSettings: getPointSettings(),
    settings: getBusinessSettings(),
  });
});

app.put('/api/customer/profile', requireAuth, requireRole('customer'), (req: AuthenticatedRequest, res) => {
  const u = req.authUser!;
  const { fullName, email, gender, birthDate, address } = req.body || {};
  const cleanName = String(fullName || '').trim();
  const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Format email tidak valid.' });
  }

  const memberRow = db.prepare('SELECT id FROM members WHERE user_id = ?').get(u.id) as { id: number } | undefined;
  if (!memberRow) return res.status(404).json({ error: 'Data member tidak ditemukan.' });

  if (cleanEmail) {
    const dupUser = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(cleanEmail, u.id);
    const dupMember = db.prepare('SELECT id FROM members WHERE email = ? AND id != ?').get(cleanEmail, memberRow.id);
    if (dupUser || dupMember) {
      return res.status(409).json({ error: 'Email sudah digunakan oleh akun lain.' });
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(cleanName, cleanEmail, u.id);
    db.prepare(
      `UPDATE members SET full_name = ?, email = ?, gender = ?, birth_date = ?, address = ? WHERE id = ?`,
    ).run(
      cleanName,
      cleanEmail,
      gender ? String(gender).trim() : null,
      birthDate ? String(birthDate).trim() : null,
      address ? String(address).trim() : null,
      memberRow.id,
    );
    logActivity(u.id, cleanName, 'customer', 'Update Profil', `Member ${cleanName} memperbarui data profil pribadi.`);
    db.exec('COMMIT');
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal menyimpan profil.' });
  }

  const updatedMember = getMemberByIdEnriched(memberRow.id);
  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(u.id) as any;
  res.json({ user: mapUser(updatedUser), member: updatedMember });
});

app.post('/api/customer/redemptions', requireAuth, requireRole('customer'), (req: AuthenticatedRequest, res) => {
  const u = req.authUser!;
  const rewardId = Number(req.body?.rewardId);
  if (!rewardId) return res.status(400).json({ error: 'Pilih reward yang ingin ditukar.' });

  const memberRow = db.prepare('SELECT * FROM members WHERE user_id = ?').get(u.id) as any;
  if (!memberRow) return res.status(404).json({ error: 'Member tidak ditemukan.' });

  const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(rewardId) as any;
  if (!reward || reward.status !== 'active') {
    return res.status(404).json({ error: 'Reward tidak tersedia atau sedang nonaktif.' });
  }
  if (reward.redeemed_count >= reward.quota) {
    return res.status(400).json({ error: 'Kuota reward ini sudah habis.' });
  }
  if (new Date(reward.valid_until + 'T23:59:59Z').getTime() < Date.now()) {
    return res.status(400).json({ error: 'Masa berlaku reward ini sudah berakhir.' });
  }

  // Check pending redemptions reserved points + balance
  const pendingRow = db
    .prepare(
      "SELECT COALESCE(SUM(points_used), 0) AS reserved FROM redemptions WHERE member_id = ? AND redemption_status = 'pending'",
    )
    .get(memberRow.id) as { reserved: number };
  const availablePoints = memberRow.points_balance - pendingRow.reserved;
  if (availablePoints < reward.required_points) {
    return res.status(400).json({
      error: `Poin tersedia tidak mencukupi (tersedia ${availablePoints} poin, dibutuhkan ${reward.required_points} poin).`,
    });
  }

  const countRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM redemptions').get() as { max_id: number };
  const redemptionCode = generateRedemptionCode(countRow.max_id + 1, nextRandomSuffix());
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO redemptions (member_id, reward_id, reward_name, redemption_code, points_used, redemption_status, created_at, notes)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
    )
    .run(memberRow.id, reward.id, reward.reward_name, redemptionCode, reward.required_points, now, 'Menunggu verifikasi kasir/admin');

  logActivity(
    u.id,
    memberRow.full_name,
    'customer',
    'Ajukan Penukaran Reward',
    `${memberRow.full_name} mengajukan penukaran ${reward.reward_name} (${redemptionCode}).`,
  );

  const created = db
    .prepare(
      `SELECT r.*, m.member_code, m.full_name AS member_name, m.phone AS member_phone
       FROM redemptions r JOIN members m ON m.id = r.member_id WHERE r.id = ?`,
    )
    .get(Number(info.lastInsertRowid)) as any;

  res.status(201).json({
    redemption: {
      id: created.id,
      memberId: created.member_id,
      memberCode: created.member_code,
      memberName: created.member_name,
      memberPhone: created.member_phone,
      rewardId: created.reward_id,
      rewardName: created.reward_name,
      redemptionCode: created.redemption_code,
      pointsUsed: created.points_used,
      redemptionStatus: created.redemption_status,
      createdAt: created.created_at,
      verifiedBy: created.verified_by,
      verifiedAt: created.verified_at,
      notes: created.notes,
    },
  });
});

// ---------- STAFF: MEMBERS DATABASE ----------

app.get('/api/members', requireAuth, requireRole('owner', 'admin', 'kasir'), (req, res) => {
  const category = String(req.query.category || 'all');
  const search = String(req.query.search || '').trim().toLowerCase();
  let members = getEnrichedMembers();

  if (category !== 'all') {
    members = members.filter((m) => m.category === category);
  }
  if (search) {
    members = members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(search) ||
        m.memberCode.toLowerCase().includes(search) ||
        m.phone.toLowerCase().includes(search) ||
        (m.email || '').toLowerCase().includes(search),
    );
  }
  res.json({ members });
});

app.get('/api/members/:id', requireAuth, requireRole('owner', 'admin', 'kasir'), (req, res) => {
  const id = Number(req.params.id);
  const member = getMemberByIdEnriched(id);
  if (!member) return res.status(404).json({ error: 'Member tidak ditemukan.' });
  const transactions = getTransactionsWithItems({ memberId: id, limit: 100 });
  const pointHistory = db
    .prepare(
      `SELECT ph.*, t.transaction_code
       FROM point_history ph
       LEFT JOIN transactions t ON t.id = ph.transaction_id
       WHERE ph.member_id = ?
       ORDER BY ph.created_at DESC, ph.id DESC
       LIMIT 100`,
    )
    .all(id)
    .map((ph: any) => ({
      id: ph.id,
      memberId: ph.member_id,
      transactionId: ph.transaction_id,
      transactionCode: ph.transaction_code,
      redemptionId: ph.redemption_id,
      pointType: ph.point_type,
      points: ph.points,
      balanceAfter: ph.balance_after,
      description: ph.description,
      createdAt: ph.created_at,
      createdBy: ph.created_by,
    }));
  res.json({ member, transactions, pointHistory });
});

app.post('/api/members', requireAuth, requireRole('owner', 'admin', 'kasir'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const { fullName, phone, email, gender, birthDate, address, password } = req.body || {};

  const cleanName = String(fullName || '').trim();
  const normalizedPhone = normalizeIndonesianPhone(String(phone || ''));
  const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;
  const cleanPassword = password ? String(password) : 'wekkers2017';

  if (cleanName.length < 2) return res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
  if (!isValidIndonesianPhone(normalizedPhone)) {
    return res.status(400).json({ error: 'Nomor WhatsApp tidak valid (gunakan 08...).' });
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Format email tidak valid.' });
  }

  const dupPhone = db.prepare('SELECT id FROM members WHERE phone = ?').get(normalizedPhone) || db.prepare('SELECT id FROM users WHERE phone = ?').get(normalizedPhone);
  if (dupPhone) return res.status(409).json({ error: 'Nomor WhatsApp sudah terdaftar.' });
  if (cleanEmail) {
    const dupEmail = db.prepare('SELECT id FROM members WHERE email = ?').get(cleanEmail) || db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (dupEmail) return res.status(409).json({ error: 'Email sudah digunakan.' });
  }

  const now = new Date().toISOString();
  const year = new Date().getFullYear();

  try {
    db.exec('BEGIN IMMEDIATE');
    const userInfo = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, status, created_at)
         VALUES (?, ?, ?, ?, 'customer', 'active', ?)`,
      )
      .run(cleanName, cleanEmail, normalizedPhone, hashPassword(cleanPassword), now);
    const uid = Number(userInfo.lastInsertRowid);

    const maxRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM members').get() as { max_id: number };
    const memberCode = generateMemberCode(year, maxRow.max_id + 1);
    const qrToken = nextQrToken();

    const mInfo = db
      .prepare(
        `INSERT INTO members (member_code, user_id, full_name, phone, email, gender, birth_date, address, join_date, member_status, qr_token, points_balance)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0)`,
      )
      .run(
        memberCode,
        uid,
        cleanName,
        normalizedPhone,
        cleanEmail,
        gender ? String(gender).trim() : null,
        birthDate ? String(birthDate).trim() : null,
        address ? String(address).trim() : null,
        now,
        qrToken,
      );

    logActivity(staff.id, staff.name, staff.role, 'Tambah Member', `${staff.name} mendaftarkan member ${cleanName} (${memberCode}).`);
    db.exec('COMMIT');
    triggerAutoSyncIfEnabled(staff.name);

    const member = getMemberByIdEnriched(Number(mInfo.lastInsertRowid));
    return res.status(201).json({ member });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal menambahkan pelanggan.' });
  }
});

app.put('/api/members/:id', requireAuth, requireRole('owner', 'admin'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM members WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Member tidak ditemukan.' });

  const { fullName, phone, email, gender, birthDate, address, memberStatus } = req.body || {};
  const cleanName = String(fullName || existing.full_name).trim();
  const normalizedPhone = normalizeIndonesianPhone(String(phone || existing.phone));
  const cleanEmail = email !== undefined ? (email && String(email).trim() ? String(email).trim().toLowerCase() : null) : existing.email;
  const cleanStatus = memberStatus === 'inactive' ? 'inactive' : 'active';

  if (cleanName.length < 2) return res.status(400).json({ error: 'Nama pelanggan minimal 2 karakter.' });
  if (!isValidIndonesianPhone(normalizedPhone)) return res.status(400).json({ error: 'Nomor WhatsApp tidak valid.' });

  const dupPhone = db.prepare('SELECT id FROM members WHERE phone = ? AND id != ?').get(normalizedPhone, id);
  if (dupPhone) return res.status(409).json({ error: 'Nomor WhatsApp sudah dipakai member lain.' });

  if (cleanEmail) {
    const dupEmail = db.prepare('SELECT id FROM members WHERE email = ? AND id != ?').get(cleanEmail, id);
    if (dupEmail) return res.status(409).json({ error: 'Email sudah dipakai member lain.' });
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE members SET full_name = ?, phone = ?, email = ?, gender = ?, birth_date = ?, address = ?, member_status = ? WHERE id = ?`,
    ).run(
      cleanName,
      normalizedPhone,
      cleanEmail,
      gender !== undefined ? (gender ? String(gender).trim() : null) : existing.gender,
      birthDate !== undefined ? (birthDate ? String(birthDate).trim() : null) : existing.birth_date,
      address !== undefined ? (address ? String(address).trim() : null) : existing.address,
      cleanStatus,
      id,
    );
    if (existing.user_id) {
      db.prepare('UPDATE users SET name = ?, phone = ?, email = ?, status = ? WHERE id = ?').run(
        cleanName,
        normalizedPhone,
        cleanEmail,
        cleanStatus,
        existing.user_id,
      );
    }
    logActivity(staff.id, staff.name, staff.role, 'Edit Member', `${staff.name} memperbarui data member ${existing.member_code}.`);
    db.exec('COMMIT');
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal memperbarui data member.' });
  }

  res.json({ member: getMemberByIdEnriched(id) });
});

app.post('/api/members/verify-qr', requireAuth, requireRole('owner', 'admin', 'kasir'), (req: AuthenticatedRequest, res) => {
  const rawCode = String(req.body?.code || '').trim();
  if (!rawCode) return res.status(400).json({ error: 'Masukkan kode QR atau ID Member.' });

  let memberCode = rawCode;
  let qrToken: string | null = null;

  if (rawCode.startsWith('WEKKER:')) {
    const parts = rawCode.split(':');
    memberCode = parts[1] || '';
    qrToken = parts[2] || null;
  }

  const row = db
    .prepare(
      `SELECT id, member_code, qr_token FROM members
       WHERE upper(member_code) = upper(?) OR upper(qr_token) = upper(?)`,
    )
    .get(memberCode, rawCode) as { id: number; member_code: string; qr_token: string } | undefined;

  if (!row) {
    return res.status(404).json({ error: 'Kartu member tidak ditemukan.' });
  }
  if (qrToken && row.qr_token !== qrToken) {
    return res.status(403).json({ error: 'Token QR Code tidak cocok atau tidak valid.' });
  }

  const member = getMemberByIdEnriched(row.id);
  const pendingRedemptions = db
    .prepare(
      `SELECT r.*, m.member_code, m.full_name AS member_name, m.phone AS member_phone
       FROM redemptions r JOIN members m ON m.id = r.member_id
       WHERE r.member_id = ? AND r.redemption_status IN ('pending', 'approved')
       ORDER BY r.created_at DESC`,
    )
    .all(row.id)
    .map((r: any) => ({
      id: r.id,
      memberId: r.member_id,
      memberCode: r.member_code,
      memberName: r.member_name,
      memberPhone: r.member_phone,
      rewardId: r.reward_id,
      rewardName: r.reward_name,
      redemptionCode: r.redemption_code,
      pointsUsed: r.points_used,
      redemptionStatus: r.redemption_status,
      createdAt: r.created_at,
      verifiedBy: r.verified_by,
      verifiedAt: r.verified_at,
      notes: r.notes,
    }));

  res.json({ verified: true, member, pendingRedemptions });
});

// ---------- PRODUCTS / MENU ----------

app.get('/api/products', requireAuth, requireRole('owner', 'admin', 'kasir'), (_req, res) => {
  const products = db
    .prepare('SELECT * FROM products ORDER BY id DESC')
    .all()
    .map((p: any) => ({
      id: p.id,
      productName: p.product_name,
      category: p.category,
      price: p.price,
      image: p.image,
      status: p.status,
      createdAt: p.created_at,
    }));
  res.json({ products });
});

app.post('/api/products', requireAuth, requireRole('owner', 'admin'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const { productName, category, price, image, status } = req.body || {};
  const cleanName = String(productName || '').trim();
  const cleanCategory = String(category || 'Menu Utama').trim();
  const cleanPrice = Math.round(Number(price) || 0);
  const cleanImage = String(image || '/src/assets/images/menu_lunch_box_1796481168151.jpg').trim();
  const cleanStatus = status === 'inactive' ? 'inactive' : 'active';

  if (cleanName.length < 2 || cleanPrice <= 0) {
    return res.status(400).json({ error: 'Nama produk dan harga positif wajib diisi.' });
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO products (product_name, category, price, image, status, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(cleanName, cleanCategory, cleanPrice, cleanImage, cleanStatus, now);

  logActivity(staff.id, staff.name, staff.role, 'Tambah Produk', `${staff.name} menambahkan menu ${cleanName}.`);
  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(info.lastInsertRowid)) as any;
  res.status(201).json({
    product: {
      id: created.id,
      productName: created.product_name,
      category: created.category,
      price: created.price,
      image: created.image,
      status: created.status,
      createdAt: created.created_at,
    },
  });
});

app.put('/api/products/:id', requireAuth, requireRole('owner', 'admin'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan.' });

  const { productName, category, price, image, status } = req.body || {};
  const cleanName = String(productName ?? existing.product_name).trim();
  const cleanCategory = String(category ?? existing.category).trim();
  const cleanPrice = price !== undefined ? Math.round(Number(price)) : existing.price;
  const cleanImage = String(image ?? existing.image).trim();
  const cleanStatus = status === 'inactive' ? 'inactive' : 'active';

  if (cleanName.length < 2 || cleanPrice <= 0) {
    return res.status(400).json({ error: 'Nama produk dan harga valid wajib diisi.' });
  }

  db.prepare(`UPDATE products SET product_name = ?, category = ?, price = ?, image = ?, status = ? WHERE id = ?`).run(
    cleanName,
    cleanCategory,
    cleanPrice,
    cleanImage,
    cleanStatus,
    id,
  );
  logActivity(staff.id, staff.name, staff.role, 'Edit Produk', `${staff.name} mengubah menu ${cleanName}.`);
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
  res.json({
    product: {
      id: updated.id,
      productName: updated.product_name,
      category: updated.category,
      price: updated.price,
      image: updated.image,
      status: updated.status,
      createdAt: updated.created_at,
    },
  });
});

// ---------- TRANSACTIONS & ATOMIC POINTS ----------

app.get('/api/transactions', requireAuth, requireRole('owner', 'admin', 'kasir'), (req, res) => {
  const memberId = req.query.memberId ? Number(req.query.memberId) : undefined;
  const startDate = req.query.startDate ? String(req.query.startDate) : undefined;
  const endDate = req.query.endDate ? String(req.query.endDate) : undefined;
  const search = req.query.search ? String(req.query.search) : undefined;

  const transactions = getTransactionsWithItems({ memberId, startDate, endDate, search });
  res.json({ transactions });
});

app.post('/api/transactions', requireAuth, requireRole('owner', 'admin', 'kasir'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const { memberId, transactionDate, items, discount, paymentMethod, notes } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Pilih minimal 1 produk untuk dicatat.' });
  }
  const validPayments = ['Tunai', 'Transfer', 'QRIS', 'Lainnya'];
  if (!validPayments.includes(paymentMethod)) {
    return res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
  }

  const parsedItems = items.map((it: any) => ({
    productId: it.productId ? Number(it.productId) : null,
    productName: String(it.productName || '').trim(),
    quantity: Math.max(1, Math.floor(Number(it.quantity) || 0)),
    unitPrice: Math.max(0, Math.round(Number(it.unitPrice) || 0)),
  }));

  if (parsedItems.some((it) => !it.productName || it.quantity <= 0 || it.unitPrice <= 0)) {
    return res.status(400).json({ error: 'Setiap item produk harus memiliki nama, jumlah, dan harga valid.' });
  }

  const totals = computeTransactionTotals(parsedItems, Number(discount) || 0);
  const txDate = transactionDate ? new Date(transactionDate).toISOString() : new Date().toISOString();
  const now = new Date().toISOString();
  const numericMemberId = memberId ? Number(memberId) : null;

  try {
    db.exec('BEGIN IMMEDIATE');
    let memberRow: any = null;
    if (numericMemberId) {
      memberRow = db.prepare('SELECT * FROM members WHERE id = ?').get(numericMemberId);
      if (!memberRow) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Member tidak ditemukan.' });
      }
      if (memberRow.member_status !== 'active') {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Status member tidak aktif.' });
      }
    }

    const pointSettings = getPointSettings();
    const pointsAwarded = memberRow
      ? calculateEarnedPoints(
          { subtotal: totals.subtotal, discount: totals.discount, status: 'completed' },
          pointSettings,
        )
      : 0;

    const maxTx = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM transactions').get() as { max_id: number };
    const txCode = generateTransactionCode(txDate, maxTx.max_id + 1);

    const txInfo = db
      .prepare(
        `INSERT INTO transactions (
           transaction_code, member_id, cashier_id, cashier_name, transaction_date,
           subtotal, discount, total, payment_method, status, notes, points_awarded, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?)`,
      )
      .run(
        txCode,
        numericMemberId,
        staff.id,
        staff.name,
        txDate,
        totals.subtotal,
        totals.discount,
        totals.total,
        paymentMethod,
        notes ? String(notes).trim() : null,
        pointsAwarded,
        now,
        now,
      );
    const txId = Number(txInfo.lastInsertRowid);

    const insertItem = db.prepare(
      `INSERT INTO transaction_items (transaction_id, product_id, product_name, quantity, unit_price, subtotal)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (const item of parsedItems) {
      insertItem.run(txId, item.productId, item.productName, item.quantity, item.unitPrice, item.quantity * item.unitPrice);
    }

    if (memberRow && pointsAwarded > 0) {
      const existingPointForTx = db
        .prepare("SELECT id FROM point_history WHERE transaction_id = ? AND point_type = 'earn'")
        .get(txId);
      if (!existingPointForTx) {
        const newBalance = memberRow.points_balance + pointsAwarded;
        db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(newBalance, memberRow.id);
        db.prepare(
          `INSERT INTO point_history (member_id, transaction_id, point_type, points, balance_after, description, created_at, created_by)
           VALUES (?, ?, 'earn', ?, ?, ?, ?, ?)`,
        ).run(
          memberRow.id,
          txId,
          pointsAwarded,
          newBalance,
          `Perolehan poin transaksi ${txCode}`,
          now,
          staff.name,
        );
      }
    }

    logActivity(
      staff.id,
      staff.name,
      staff.role,
      'Catat Transaksi',
      `${staff.name} mencatat transaksi ${txCode} senilai Rp ${totals.total.toLocaleString('id-ID')}${
        memberRow ? ` untuk ${memberRow.full_name} (+${pointsAwarded} poin)` : ''
      }.`,
    );
    db.exec('COMMIT');
    triggerAutoSyncIfEnabled(staff.name);

    const createdTx = getTransactionsWithItems().find((t) => t.id === txId);
    return res.status(201).json({ transaction: createdTx });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal menyimpan transaksi.' });
  }
});

app.put('/api/transactions/:id', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
  if (existing.status === 'cancelled') {
    return res.status(400).json({ error: 'Transaksi yang sudah dibatalkan tidak dapat diubah.' });
  }

  const { paymentMethod, notes } = req.body || {};
  const validPayments = ['Tunai', 'Transfer', 'QRIS', 'Lainnya'];
  const cleanPayment = validPayments.includes(paymentMethod) ? paymentMethod : existing.payment_method;
  const cleanNotes = notes !== undefined ? (notes ? String(notes).trim() : null) : existing.notes;
  const now = new Date().toISOString();

  db.prepare('UPDATE transactions SET payment_method = ?, notes = ?, updated_at = ? WHERE id = ?').run(
    cleanPayment,
    cleanNotes,
    now,
    id,
  );
  logActivity(staff.id, staff.name, staff.role, 'Edit Transaksi', `${staff.name} memperbarui transaksi ${existing.transaction_code}.`);
  const updated = getTransactionsWithItems().find((t) => t.id === id);
  res.json({ transaction: updated });
});

app.post('/api/transactions/:id/cancel', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const reason = String(req.body?.reason || '').trim();
  if (reason.length < 3) {
    return res.status(400).json({ error: 'Alasan pembatalan transaksi wajib diisi (minimal 3 karakter).' });
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as any;
    if (!tx) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    }
    if (tx.status === 'cancelled') {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Transaksi ini sudah dibatalkan sebelumnya.' });
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE transactions SET status = 'cancelled', cancel_reason = ?, updated_at = ? WHERE id = ?`,
    ).run(reason, now, id);

    if (tx.member_id && tx.points_awarded > 0) {
      const member = db.prepare('SELECT * FROM members WHERE id = ?').get(tx.member_id) as any;
      if (member) {
        const newBalance = Math.max(0, member.points_balance - tx.points_awarded);
        db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(newBalance, member.id);
        db.prepare(
          `INSERT INTO point_history (member_id, transaction_id, point_type, points, balance_after, description, created_at, created_by)
           VALUES (?, ?, 'revoke', ?, ?, ?, ?, ?)`,
        ).run(
          member.id,
          id,
          -tx.points_awarded,
          newBalance,
          `Pembatalan transaksi ${tx.transaction_code}: ${reason}`,
          now,
          staff.name,
        );
      }
    }

    logActivity(
      staff.id,
      staff.name,
      staff.role,
      'Batalkan Transaksi',
      `${staff.name} membatalkan transaksi ${tx.transaction_code} dengan alasan: ${reason}.`,
    );
    db.exec('COMMIT');
    triggerAutoSyncIfEnabled(staff.name);
    const updated = getTransactionsWithItems().find((t) => t.id === id);
    return res.json({ transaction: updated });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal membatalkan transaksi.' });
  }
});

// ---------- LOYALTY POINT SETTINGS & LEDGER ----------

app.get('/api/loyalty/settings', requireAuth, requireRole('owner', 'admin', 'kasir'), (_req, res) => {
  res.json({ pointSettings: getPointSettings() });
});

app.put('/api/loyalty/settings', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const { minimumPurchase, pointBaseAmount, pointValue, maxPointsPerTx, calculationRule, activeStatus } =
    req.body || {};

  const minP = Math.max(0, Math.round(Number(minimumPurchase) || 0));
  const baseAmt = Math.max(1000, Math.round(Number(pointBaseAmount) || 25000));
  const val = Math.max(1, Math.round(Number(pointValue) || 1));
  const maxP = Math.max(0, Math.round(Number(maxPointsPerTx) || 0));
  const rule = calculationRule === 'before_discount' ? 'before_discount' : 'after_discount';
  const active = activeStatus ? 1 : 0;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE point_settings
     SET minimum_purchase = ?, point_base_amount = ?, point_value = ?, max_points_per_tx = ?, calculation_rule = ?, active_status = ?, updated_at = ?
     WHERE id = 1`,
  ).run(minP, baseAmt, val, maxP, rule, active, now);

  logActivity(
    staff.id,
    staff.name,
    staff.role,
    'Ubah Aturan Poin',
    `${staff.name} memperbarui skema poin: Rp ${baseAmt.toLocaleString('id-ID')} = ${val} poin.`,
  );
  res.json({ pointSettings: getPointSettings() });
});

app.get('/api/loyalty/history', requireAuth, requireRole('owner', 'admin', 'kasir'), (req, res) => {
  const memberId = req.query.memberId ? Number(req.query.memberId) : null;
  const rows = memberId
    ? db
        .prepare(
          `SELECT ph.*, m.member_code, m.full_name AS member_name, t.transaction_code
           FROM point_history ph
           JOIN members m ON m.id = ph.member_id
           LEFT JOIN transactions t ON t.id = ph.transaction_id
           WHERE ph.member_id = ?
           ORDER BY ph.created_at DESC, ph.id DESC LIMIT 200`,
        )
        .all(memberId)
    : db
        .prepare(
          `SELECT ph.*, m.member_code, m.full_name AS member_name, t.transaction_code
           FROM point_history ph
           JOIN members m ON m.id = ph.member_id
           LEFT JOIN transactions t ON t.id = ph.transaction_id
           ORDER BY ph.created_at DESC, ph.id DESC LIMIT 200`,
        )
        .all();

  res.json({
    history: rows.map((ph: any) => ({
      id: ph.id,
      memberId: ph.member_id,
      memberCode: ph.member_code,
      memberName: ph.member_name,
      transactionId: ph.transaction_id,
      transactionCode: ph.transaction_code,
      redemptionId: ph.redemption_id,
      pointType: ph.point_type,
      points: ph.points,
      balanceAfter: ph.balance_after,
      description: ph.description,
      createdAt: ph.created_at,
      createdBy: ph.created_by,
    })),
  });
});

app.post('/api/loyalty/adjust', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const memberId = Number(req.body?.memberId);
  const delta = Math.round(Number(req.body?.points) || 0);
  const reason = String(req.body?.reason || '').trim();

  if (!memberId || delta === 0) {
    return res.status(400).json({ error: 'Pilih member dan masukkan jumlah poin penyesuaian (tidak nol).' });
  }
  if (reason.length < 4) {
    return res.status(400).json({ error: 'Alasan penyesuaian manual poin wajib diisi.' });
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId) as any;
    if (!member) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Member tidak ditemukan.' });
    }
    const newBalance = member.points_balance + delta;
    if (newBalance < 0) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Saldo poin tidak boleh menjadi negatif.' });
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(newBalance, member.id);
    db.prepare(
      `INSERT INTO point_history (member_id, point_type, points, balance_after, description, created_at, created_by)
       VALUES (?, 'adjust', ?, ?, ?, ?, ?)`,
    ).run(member.id, delta, newBalance, `Penyesuaian manual Owner: ${reason}`, now, staff.name);

    logActivity(
      staff.id,
      staff.name,
      staff.role,
      'Penyesuaian Poin Manual',
      `${staff.name} menyesuaikan poin ${member.member_code} sebesar ${delta > 0 ? `+${delta}` : delta} (${reason}).`,
    );
    db.exec('COMMIT');
    return res.json({ member: getMemberByIdEnriched(member.id) });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal menyesuaikan poin.' });
  }
});

// ---------- REWARDS & REDEMPTIONS ----------

app.get('/api/rewards', requireAuth, requireRole('owner', 'admin', 'kasir'), (_req, res) => {
  const rewards = db
    .prepare('SELECT * FROM rewards ORDER BY id DESC')
    .all()
    .map((r: any) => ({
      id: r.id,
      rewardName: r.reward_name,
      rewardType: r.reward_type,
      description: r.description,
      terms: r.terms,
      image: r.image,
      requiredPoints: r.required_points,
      quota: r.quota,
      redeemedCount: r.redeemed_count,
      validUntil: r.valid_until,
      status: r.status,
    }));
  res.json({ rewards });
});

app.post('/api/rewards', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const { rewardName, rewardType, description, terms, image, requiredPoints, quota, validUntil, status } =
    req.body || {};

  const cleanName = String(rewardName || '').trim();
  const cleanType = String(rewardType || 'Gratis Menu').trim();
  const cleanDesc = String(description || '').trim();
  const cleanTerms = String(terms || 'Tunjukkan kode penukaran kepada kasir Wekker’s.').trim();
  const cleanImg = String(image || '/src/assets/images/hero_ayam_kremes_1796481170086.jpg').trim();
  const reqPts = Math.max(1, Math.round(Number(requiredPoints) || 0));
  const cleanQuota = Math.max(1, Math.round(Number(quota) || 50));
  const cleanValid = String(validUntil || '2027-12-31').slice(0, 10);
  const cleanStatus = status === 'inactive' ? 'inactive' : 'active';

  if (cleanName.length < 2 || !cleanDesc) {
    return res.status(400).json({ error: 'Nama dan deskripsi reward wajib diisi.' });
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO rewards (reward_name, reward_type, description, terms, image, required_points, quota, redeemed_count, valid_until, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    )
    .run(cleanName, cleanType, cleanDesc, cleanTerms, cleanImg, reqPts, cleanQuota, cleanValid, cleanStatus, now);

  logActivity(staff.id, staff.name, staff.role, 'Tambah Reward', `${staff.name} membuat reward ${cleanName} (${reqPts} poin).`);
  const created = db.prepare('SELECT * FROM rewards WHERE id = ?').get(Number(info.lastInsertRowid)) as any;
  res.status(201).json({
    reward: {
      id: created.id,
      rewardName: created.reward_name,
      rewardType: created.reward_type,
      description: created.description,
      terms: created.terms,
      image: created.image,
      requiredPoints: created.required_points,
      quota: created.quota,
      redeemedCount: created.redeemed_count,
      validUntil: created.valid_until,
      status: created.status,
    },
  });
});

app.put('/api/rewards/:id', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM rewards WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Reward tidak ditemukan.' });

  const { rewardName, rewardType, description, terms, image, requiredPoints, quota, validUntil, status } =
    req.body || {};

  db.prepare(
    `UPDATE rewards
     SET reward_name = ?, reward_type = ?, description = ?, terms = ?, image = ?, required_points = ?, quota = ?, valid_until = ?, status = ?
     WHERE id = ?`,
  ).run(
    String(rewardName ?? existing.reward_name).trim(),
    String(rewardType ?? existing.reward_type).trim(),
    String(description ?? existing.description).trim(),
    String(terms ?? existing.terms).trim(),
    String(image ?? existing.image).trim(),
    Math.max(1, Math.round(Number(requiredPoints ?? existing.required_points))),
    Math.max(existing.redeemed_count, Math.round(Number(quota ?? existing.quota))),
    String(validUntil ?? existing.valid_until).slice(0, 10),
    status === 'inactive' ? 'inactive' : 'active',
    id,
  );

  logActivity(staff.id, staff.name, staff.role, 'Edit Reward', `${staff.name} memperbarui reward #${id}.`);
  const updated = db.prepare('SELECT * FROM rewards WHERE id = ?').get(id) as any;
  res.json({
    reward: {
      id: updated.id,
      rewardName: updated.reward_name,
      rewardType: updated.reward_type,
      description: updated.description,
      terms: updated.terms,
      image: updated.image,
      requiredPoints: updated.required_points,
      quota: updated.quota,
      redeemedCount: updated.redeemed_count,
      validUntil: updated.valid_until,
      status: updated.status,
    },
  });
});

app.get('/api/redemptions', requireAuth, requireRole('owner', 'admin', 'kasir'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, m.member_code, m.full_name AS member_name, m.phone AS member_phone
       FROM redemptions r JOIN members m ON m.id = r.member_id
       ORDER BY r.created_at DESC, r.id DESC LIMIT 200`,
    )
    .all();

  res.json({
    redemptions: rows.map((r: any) => ({
      id: r.id,
      memberId: r.member_id,
      memberCode: r.member_code,
      memberName: r.member_name,
      memberPhone: r.member_phone,
      rewardId: r.reward_id,
      rewardName: r.reward_name,
      redemptionCode: r.redemption_code,
      pointsUsed: r.points_used,
      redemptionStatus: r.redemption_status,
      createdAt: r.created_at,
      verifiedBy: r.verified_by,
      verifiedAt: r.verified_at,
      notes: r.notes,
    })),
  });
});

// Staff direct redemption or verification of customer's pending redemption
app.post('/api/redemptions/create-direct', requireAuth, requireRole('owner', 'admin', 'kasir'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const memberId = Number(req.body?.memberId);
  const rewardId = Number(req.body?.rewardId);
  if (!memberId || !rewardId) {
    return res.status(400).json({ error: 'Pilih member dan reward.' });
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(memberId) as any;
    const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(rewardId) as any;
    if (!member || !reward || reward.status !== 'active') {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Member atau reward tidak valid.' });
    }
    if (reward.redeemed_count >= reward.quota) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Kuota reward sudah habis.' });
    }
    if (member.points_balance < reward.required_points) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Saldo poin member tidak mencukupi.' });
    }

    const now = new Date().toISOString();
    const maxR = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM redemptions').get() as { max_id: number };
    const code = generateRedemptionCode(maxR.max_id + 1, nextRandomSuffix());

    const rInfo = db
      .prepare(
        `INSERT INTO redemptions (member_id, reward_id, reward_name, redemption_code, points_used, redemption_status, created_at, verified_by, verified_at, notes)
         VALUES (?, ?, ?, ?, ?, 'approved', ?, ?, ?, 'Penukaran langsung di kasir')`,
      )
      .run(member.id, reward.id, reward.reward_name, code, reward.required_points, now, staff.name, now);

    const newBalance = member.points_balance - reward.required_points;
    db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(newBalance, member.id);
    db.prepare('UPDATE rewards SET redeemed_count = redeemed_count + 1 WHERE id = ?').run(reward.id);
    db.prepare(
      `INSERT INTO point_history (member_id, redemption_id, point_type, points, balance_after, description, created_at, created_by)
       VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?)`,
    ).run(
      member.id,
      Number(rInfo.lastInsertRowid),
      -reward.required_points,
      newBalance,
      `Penukaran reward ${reward.reward_name} (${code})`,
      now,
      staff.name,
    );

    logActivity(
      staff.id,
      staff.name,
      staff.role,
      'Penukaran Reward Kasir',
      `${staff.name} memproses penukaran ${reward.reward_name} untuk ${member.member_code} (${code}).`,
    );
    db.exec('COMMIT');
    triggerAutoSyncIfEnabled(staff.name);
    return res.status(201).json({ ok: true, redemptionCode: code });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal memproses penukaran reward.' });
  }
});

app.post('/api/redemptions/:id/verify', requireAuth, requireRole('owner', 'admin', 'kasir'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const action = String(req.body?.action || '');
  if (!['approve', 'use', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Aksi verifikasi tidak valid.' });
  }

  try {
    db.exec('BEGIN IMMEDIATE');
    const r = db.prepare('SELECT * FROM redemptions WHERE id = ?').get(id) as any;
    if (!r) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Data penukaran tidak ditemukan.' });
    }
    const now = new Date().toISOString();

    if (action === 'approve') {
      if (r.redemption_status !== 'pending') {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Penukaran ini sudah diproses sebelumnya.' });
      }
      const member = db.prepare('SELECT * FROM members WHERE id = ?').get(r.member_id) as any;
      const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(r.reward_id) as any;
      if (!member || !reward) {
        db.exec('ROLLBACK');
        return res.status(404).json({ error: 'Member atau reward terkait tidak ditemukan.' });
      }
      if (member.points_balance < r.points_used) {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Saldo poin member tidak lagi mencukupi.' });
      }
      if (reward.redeemed_count >= reward.quota) {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Kuota reward sudah habis.' });
      }

      const newBalance = member.points_balance - r.points_used;
      db.prepare('UPDATE members SET points_balance = ? WHERE id = ?').run(newBalance, member.id);
      db.prepare('UPDATE rewards SET redeemed_count = redeemed_count + 1 WHERE id = ?').run(reward.id);
      db.prepare(
        `UPDATE redemptions SET redemption_status = 'approved', verified_by = ?, verified_at = ?, notes = 'Disetujui — voucher siap digunakan' WHERE id = ?`,
      ).run(staff.name, now, id);
      db.prepare(
        `INSERT INTO point_history (member_id, redemption_id, point_type, points, balance_after, description, created_at, created_by)
         VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?)`,
      ).run(
        member.id,
        id,
        -r.points_used,
        newBalance,
        `Penukaran reward ${r.reward_name} (${r.redemption_code})`,
        now,
        staff.name,
      );
      logActivity(
        staff.id,
        staff.name,
        staff.role,
        'Verifikasi Reward',
        `${staff.name} menyetujui penukaran ${r.redemption_code} (-${r.points_used} poin).`,
      );
    } else if (action === 'use') {
      if (r.redemption_status !== 'approved') {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Hanya voucher berstatus disetujui yang dapat ditandai sudah dipakai.' });
      }
      db.prepare(
        `UPDATE redemptions SET redemption_status = 'used', verified_by = ?, verified_at = ?, notes = 'Voucher telah digunakan di outlet' WHERE id = ?`,
      ).run(staff.name, now, id);
      logActivity(staff.id, staff.name, staff.role, 'Gunakan Voucher Reward', `${staff.name} menandai voucher ${r.redemption_code} telah dipakai.`);
    } else if (action === 'reject') {
      if (r.redemption_status !== 'pending') {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Hanya pengajuan pending yang dapat ditolak.' });
      }
      db.prepare(
        `UPDATE redemptions SET redemption_status = 'rejected', verified_by = ?, verified_at = ?, notes = ? WHERE id = ?`,
      ).run(staff.name, now, String(req.body?.notes || 'Ditolak oleh admin/kasir'), id);
      logActivity(staff.id, staff.name, staff.role, 'Tolak Penukaran Reward', `${staff.name} menolak pengajuan ${r.redemption_code}.`);
    }

    db.exec('COMMIT');
    triggerAutoSyncIfEnabled(staff.name);
    return res.json({ ok: true });
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {}
    return res.status(500).json({ error: 'Gagal memverifikasi penukaran.' });
  }
});

// ---------- PROMOTIONS ----------

app.get('/api/promotions', requireAuth, requireRole('owner', 'admin', 'kasir'), (_req, res) => {
  const promotions = db
    .prepare('SELECT * FROM promotions ORDER BY id DESC')
    .all()
    .map((pr: any) => ({
      id: pr.id,
      title: pr.title,
      category: pr.category,
      description: pr.description,
      terms: pr.terms,
      image: pr.image,
      startDate: pr.start_date,
      endDate: pr.end_date,
      status: pr.status,
    }));
  res.json({ promotions });
});

app.post('/api/promotions', requireAuth, requireRole('owner', 'admin'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const { title, category, description, terms, image, startDate, endDate, status } = req.body || {};
  const cleanTitle = String(title || '').trim();
  const cleanDesc = String(description || '').trim();
  if (cleanTitle.length < 3 || !cleanDesc) {
    return res.status(400).json({ error: 'Judul dan deskripsi promo wajib diisi.' });
  }
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO promotions (title, category, description, terms, image, start_date, end_date, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      cleanTitle,
      String(category || 'Promo Menu').trim(),
      cleanDesc,
      String(terms || 'Berlaku untuk member resmi Wekker’s.').trim(),
      String(image || '/src/assets/images/promo_family_feast_1796481170154.jpg').trim(),
      String(startDate || now.slice(0, 10)).slice(0, 10),
      String(endDate || '2027-12-31').slice(0, 10),
      status === 'draft' ? 'draft' : 'published',
      now,
    );
  logActivity(staff.id, staff.name, staff.role, 'Tambah Promosi', `${staff.name} membuat promosi ${cleanTitle}.`);
  const created = db.prepare('SELECT * FROM promotions WHERE id = ?').get(Number(info.lastInsertRowid)) as any;
  res.status(201).json({
    promotion: {
      id: created.id,
      title: created.title,
      category: created.category,
      description: created.description,
      terms: created.terms,
      image: created.image,
      startDate: created.start_date,
      endDate: created.end_date,
      status: created.status,
    },
  });
});

app.put('/api/promotions/:id', requireAuth, requireRole('owner', 'admin'), (req: AuthenticatedRequest, res) => {
  const staff = req.authUser!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM promotions WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Promosi tidak ditemukan.' });

  const { title, category, description, terms, image, startDate, endDate, status } = req.body || {};
  db.prepare(
    `UPDATE promotions SET title = ?, category = ?, description = ?, terms = ?, image = ?, start_date = ?, end_date = ?, status = ? WHERE id = ?`,
  ).run(
    String(title ?? existing.title).trim(),
    String(category ?? existing.category).trim(),
    String(description ?? existing.description).trim(),
    String(terms ?? existing.terms).trim(),
    String(image ?? existing.image).trim(),
    String(startDate ?? existing.start_date).slice(0, 10),
    String(endDate ?? existing.end_date).slice(0, 10),
    status === 'draft' ? 'draft' : 'published',
    id,
  );
  logActivity(staff.id, staff.name, staff.role, 'Edit Promosi', `${staff.name} memperbarui promosi #${id}.`);
  const updated = db.prepare('SELECT * FROM promotions WHERE id = ?').get(id) as any;
  res.json({
    promotion: {
      id: updated.id,
      title: updated.title,
      category: updated.category,
      description: updated.description,
      terms: updated.terms,
      image: updated.image,
      startDate: updated.start_date,
      endDate: updated.end_date,
      status: updated.status,
    },
  });
});

// ---------- BUSINESS ANALYTICS & REPORTS ----------

function resolveRangeDates(range: string, customStart?: string, customEnd?: string) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  if (range === 'today') {
    return { startDate: todayStr, endDate: todayStr };
  }
  if (range === '7d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    return { startDate: d.toISOString().slice(0, 10), endDate: todayStr };
  }
  if (range === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    return { startDate: start, endDate: todayStr };
  }
  if (range === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10);
    const end = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10);
    return { startDate: start, endDate: end };
  }
  if (range === 'year') {
    const start = new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);
    return { startDate: start, endDate: todayStr };
  }
  if (range === 'custom' && customStart && customEnd) {
    return { startDate: customStart.slice(0, 10), endDate: customEnd.slice(0, 10) };
  }
  return { startDate: '2017-01-01', endDate: '2099-12-31' };
}

app.get('/api/analytics', requireAuth, requireRole('owner', 'admin'), (req, res) => {
  const range = String(req.query.range || 'all');
  const { startDate, endDate } = resolveRangeDates(
    range,
    req.query.start ? String(req.query.start) : undefined,
    req.query.end ? String(req.query.end) : undefined,
  );

  const members = getEnrichedMembers();
  const now = new Date();
  const monthPrefix = now.toISOString().slice(0, 7);

  const completedTx = db
    .prepare(
      `SELECT * FROM transactions
       WHERE status = 'completed' AND date(transaction_date) >= date(?) AND date(transaction_date) <= date(?)
       ORDER BY transaction_date ASC`,
    )
    .all(startDate, endDate) as any[];

  const totalRevenue = completedTx.reduce((s, t) => s + t.total, 0);
  const totalTransactions = completedTx.length;
  const averageTransactionValue = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0;

  const pointStats = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN point_type = 'earn' THEN points ELSE 0 END), 0) AS awarded,
         COALESCE(SUM(CASE WHEN point_type = 'redeem' THEN ABS(points) ELSE 0 END), 0) AS redeemed
       FROM point_history
       WHERE date(created_at) >= date(?) AND date(created_at) <= date(?)`,
    )
    .get(startDate, endDate) as { awarded: number; redeemed: number };

  const popularRewardRow = db
    .prepare(
      `SELECT reward_name, COUNT(*) AS cnt
       FROM redemptions
       WHERE redemption_status IN ('approved', 'used')
         AND date(created_at) >= date(?) AND date(created_at) <= date(?)
       GROUP BY reward_id
       ORDER BY cnt DESC LIMIT 1`,
    )
    .get(startDate, endDate) as { reward_name: string; cnt: number } | undefined;

  const sortedByFreq = [...members].sort((a, b) => b.totalTransactions - a.totalTransactions || b.totalSpend - a.totalSpend);
  const sortedBySpend = [...members].sort((a, b) => b.totalSpend - a.totalSpend || b.totalTransactions - a.totalTransactions);
  const topFreq = sortedByFreq[0] && sortedByFreq[0].totalTransactions > 0 ? sortedByFreq[0] : null;

  // Monthly member growth (all members grouped by YYYY-MM)
  const monthMemberMap = new Map<string, number>();
  for (const m of members) {
    const ym = m.joinDate.slice(0, 7);
    monthMemberMap.set(ym, (monthMemberMap.get(ym) || 0) + 1);
  }
  const sortedMonths = Array.from(monthMemberMap.keys()).sort();
  let cum = 0;
  const monthlyMemberGrowth = sortedMonths.map((ym) => {
    const cnt = monthMemberMap.get(ym) || 0;
    cum += cnt;
    return { month: ym, newMembers: cnt, cumulative: cum };
  });

  // Daily transactions in filtered range
  const dailyMap = new Map<string, { count: number; revenue: number }>();
  for (const t of completedTx) {
    const d = String(t.transaction_date).slice(0, 10);
    const cur = dailyMap.get(d) || { count: 0, revenue: 0 };
    cur.count += 1;
    cur.revenue += t.total;
    dailyMap.set(d, cur);
  }
  const dailyTransactions = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({ date, count: val.count, revenue: val.revenue }));

  // Monthly revenue
  const monthlyRevMap = new Map<string, { revenue: number; transactions: number }>();
  for (const t of completedTx) {
    const ym = String(t.transaction_date).slice(0, 7);
    const cur = monthlyRevMap.get(ym) || { revenue: 0, transactions: 0 };
    cur.revenue += t.total;
    cur.transactions += 1;
    monthlyRevMap.set(ym, cur);
  }
  const monthlyRevenue = Array.from(monthlyRevMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, val]) => ({ month, revenue: val.revenue, transactions: val.transactions }));

  const newMembersCount = members.filter((m) => m.category === 'new').length;
  const returningCount = members.filter((m) => m.category === 'active' || m.category === 'loyal').length;

  const summary: AnalyticsSummary = {
    totalMembers: members.length,
    newMembersThisMonth: members.filter((m) => m.joinDate.startsWith(monthPrefix)).length,
    activeMembers: members.filter((m) => m.category === 'active' || m.category === 'loyal').length,
    totalTransactions,
    totalRevenue,
    averageTransactionValue,
    totalPointsAwarded: pointStats.awarded,
    totalPointsRedeemed: pointStats.redeemed,
    mostPopularReward: popularRewardRow ? { name: popularRewardRow.reward_name, count: popularRewardRow.cnt } : null,
    topFrequencyCustomer: topFreq
      ? {
          name: topFreq.fullName,
          memberCode: topFreq.memberCode,
          count: topFreq.totalTransactions,
          spend: topFreq.totalSpend,
        }
      : null,
    monthlyMemberGrowth,
    dailyTransactions,
    monthlyRevenue,
    newVsReturning: [
      { name: 'Member Baru', value: newMembersCount },
      { name: 'Member Aktif & Loyal', value: returningCount },
    ],
    top10BySpend: sortedBySpend.slice(0, 10).map((m) => ({
      memberCode: m.memberCode,
      fullName: m.fullName,
      totalSpend: m.totalSpend,
      totalTransactions: m.totalTransactions,
    })),
    top10ByFrequency: sortedByFreq.slice(0, 10).map((m) => ({
      memberCode: m.memberCode,
      fullName: m.fullName,
      totalTransactions: m.totalTransactions,
      totalSpend: m.totalSpend,
    })),
  };

  res.json({ summary, range: { startDate, endDate } });
});

// ---------- STAFF MANAGEMENT, LOGS, SETTINGS & BACKUP (OWNER ONLY) ----------

app.post('/api/staff/verify-password', requireAuth, requireRole('owner'), (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  const rawPassword = String(req.body?.password || '').trim();
  if (!rawPassword) {
    return res.status(400).json({ error: 'Masukkan password Manajemen Akun.' });
  }

  const envPin = process.env.ADMIN_ACCESS_PASSWORD?.trim();
  let matched = false;
  if (envPin) {
    matched = verifyConstantTimeText(rawPassword, envPin);
  } else {
    const storedHash = readSettingValue('admin_pin_hash');
    matched = storedHash ? verifyPassword(rawPassword, storedHash) : false;
  }

  if (!matched) {
    return res.status(403).json({ error: 'Password Manajemen Akun tidak sesuai.' });
  }

  logActivity(actor.id, actor.name, actor.role, 'Akses Manajemen Admin', `${actor.name} membuka menu Manajemen Admin.`);
  const unlockToken = signAdminUnlockToken(actor.id);
  return res.json({
    unlocked: true,
    unlockToken,
    expiresInSeconds: 1800,
    usesEnvOverride: Boolean(envPin),
  });
});

app.put('/api/staff/access-password', requireAuth, requireRole('owner'), requireAdminUnlock, (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  if (process.env.ADMIN_ACCESS_PASSWORD?.trim()) {
    return res.status(400).json({
      error: 'Password Manajemen Akun dikunci melalui variabel lingkungan server ADMIN_ACCESS_PASSWORD.',
    });
  }
  const newPassword = String(req.body?.newPassword || '').trim();
  if (newPassword.length < 4 || newPassword.length > 64) {
    return res.status(400).json({ error: 'Password Manajemen Akun baru harus 4–64 karakter.' });
  }
  upsertSettingValue('admin_pin_hash', hashPassword(newPassword));
  logActivity(actor.id, actor.name, actor.role, 'Ubah Password Manajemen Admin', `${actor.name} memperbarui password akses Manajemen Admin.`);
  return res.json({ ok: true });
});

app.get('/api/staff', requireAuth, requireRole('owner'), requireAdminUnlock, (_req, res) => {
  const staff = db
    .prepare("SELECT id, name, email, phone, role, status, created_at FROM users WHERE role IN ('owner', 'admin', 'kasir') ORDER BY id ASC")
    .all()
    .map((u: any) => mapUser(u));
  res.json({ staff });
});

app.post('/api/staff', requireAuth, requireRole('owner'), requireAdminUnlock, (req: AuthenticatedRequest, res) => {
  const owner = req.authUser!;
  const { name, phone, email, role, password } = req.body || {};
  const cleanName = String(name || '').trim();
  const normalizedPhone = normalizeIndonesianPhone(String(phone || ''));
  const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;
  const cleanRole = role === 'admin' ? 'admin' : 'kasir';
  const cleanPw = String(password || '');

  if (cleanName.length < 2) return res.status(400).json({ error: 'Nama staf minimal 2 karakter.' });
  if (!isValidIndonesianPhone(normalizedPhone)) return res.status(400).json({ error: 'Nomor WhatsApp staf tidak valid.' });
  if (cleanPw.length < 6) return res.status(400).json({ error: 'Password minimal 6 karakter.' });

  if (db.prepare('SELECT id FROM users WHERE phone = ?').get(normalizedPhone)) {
    return res.status(409).json({ error: 'Nomor WhatsApp sudah terdaftar.' });
  }
  if (cleanEmail && db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail)) {
    return res.status(409).json({ error: 'Email sudah digunakan.' });
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO users (name, email, phone, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)`,
    )
    .run(cleanName, cleanEmail, normalizedPhone, hashPassword(cleanPw), cleanRole, now);

  logActivity(owner.id, owner.name, 'owner', 'Tambah Staf', `${owner.name} membuat akun ${cleanRole} untuk ${cleanName}.`);
  const created = db.prepare('SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?').get(Number(info.lastInsertRowid)) as any;
  res.status(201).json({ staff: mapUser(created) });
});

app.put('/api/staff/:id', requireAuth, requireRole('owner'), requireAdminUnlock, (req: AuthenticatedRequest, res) => {
  const owner = req.authUser!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing || existing.role === 'customer') return res.status(404).json({ error: 'Akun staf tidak ditemukan.' });
  if (existing.id === owner.id && req.body?.status === 'inactive') {
    return res.status(400).json({ error: 'Tidak dapat menonaktifkan akun Owner sendiri.' });
  }

  const cleanName = String(req.body?.name ?? existing.name).trim();
  const cleanRole = existing.role === 'owner' ? 'owner' : req.body?.role === 'admin' ? 'admin' : 'kasir';
  const cleanStatus = req.body?.status === 'inactive' ? 'inactive' : 'active';

  db.prepare('UPDATE users SET name = ?, role = ?, status = ? WHERE id = ?').run(cleanName, cleanRole, cleanStatus, id);
  logActivity(owner.id, owner.name, 'owner', 'Ubah Staf', `${owner.name} memperbarui akun ${cleanName} (${cleanRole}/${cleanStatus}).`);
  const updated = db.prepare('SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?').get(id) as any;
  res.json({ staff: mapUser(updated) });
});

app.post('/api/staff/:id/reset-password', requireAuth, requireRole('owner'), requireAdminUnlock, (req: AuthenticatedRequest, res) => {
  const owner = req.authUser!;
  const id = Number(req.params.id);
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
  }
  const existing = db.prepare('SELECT id, name, role FROM users WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), id);
  logActivity(owner.id, owner.name, 'owner', 'Reset Password', `${owner.name} mereset password untuk ${existing.name}.`);
  res.json({ ok: true });
});

app.get('/api/activity-logs', requireAuth, requireRole('owner', 'admin'), (_req, res) => {
  const logs = db
    .prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 250')
    .all()
    .map((l: any) => ({
      id: l.id,
      userId: l.user_id,
      userName: l.user_name,
      userRole: l.user_role,
      activity: l.activity,
      description: l.description,
      createdAt: l.created_at,
    }));
  res.json({ logs });
});

app.get('/api/settings', requireAuth, requireRole('owner', 'admin', 'kasir'), (_req, res) => {
  res.json({ settings: getBusinessSettings() });
});

app.post('/api/settings/verify-password', requireAuth, requireRole('owner', 'admin'), (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  const rawPassword = String(req.body?.password || '').trim();
  if (!rawPassword) {
    return res.status(400).json({ error: 'Masukkan password Pengaturan.' });
  }

  const envPin = process.env.SETTINGS_ACCESS_PASSWORD?.trim();
  let matched = false;
  if (envPin) {
    matched = verifyConstantTimeText(rawPassword, envPin);
  } else {
    const storedHash = readSettingValue('settings_pin_hash');
    matched = storedHash ? verifyPassword(rawPassword, storedHash) : false;
  }

  if (!matched) {
    return res.status(403).json({ error: 'Password Pengaturan tidak sesuai.' });
  }

  logActivity(actor.id, actor.name, actor.role, 'Akses Pengaturan', `${actor.name} membuka menu Pengaturan.`);
  const unlockToken = signSettingsUnlockToken(actor.id);
  return res.json({
    unlocked: true,
    unlockToken,
    expiresInSeconds: 1800,
    usesEnvOverride: Boolean(envPin),
  });
});

app.put('/api/settings/access-password', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  if (process.env.SETTINGS_ACCESS_PASSWORD?.trim()) {
    return res.status(400).json({
      error: 'Password Pengaturan dikunci melalui variabel lingkungan server SETTINGS_ACCESS_PASSWORD.',
    });
  }
  const newPassword = String(req.body?.newPassword || '').trim();
  if (newPassword.length < 4 || newPassword.length > 64) {
    return res.status(400).json({ error: 'Password Pengaturan baru harus 4–64 karakter.' });
  }
  upsertSettingValue('settings_pin_hash', hashPassword(newPassword));
  logActivity(actor.id, actor.name, actor.role, 'Ubah Password Pengaturan', `${actor.name} memperbarui password akses menu Pengaturan.`);
  return res.json({ ok: true });
});

app.put('/api/settings', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  const allowedKeys = [
    'businessName',
    'brandName',
    'tagline',
    'establishedYear',
    'address',
    'city',
    'whatsapp',
    'instagram',
    'openHours',
    'newMemberDays',
    'activeDays',
    'loyalMinTransactions',
    'loyalMinSpend',
  ];
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`,
  );
  for (const key of allowedKeys) {
    if (req.body?.[key] !== undefined) {
      upsert.run(key, String(req.body[key]).trim(), now);
    }
  }
  logActivity(actor.id, actor.name, actor.role, 'Ubah Pengaturan', `${actor.name} memperbarui identitas & konfigurasi sistem.`);
  res.json({ settings: getBusinessSettings() });
});

app.get('/api/backup/export', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  logActivity(actor.id, actor.name, actor.role, 'Backup Database', `${actor.name} mengunduh backup JSON seluruh data Wekker's.`);
  const payload = {
    exportedAt: new Date().toISOString(),
    settings: getBusinessSettings(),
    pointSettings: getPointSettings(),
    members: getEnrichedMembers(),
    products: db.prepare('SELECT * FROM products').all(),
    transactions: getTransactionsWithItems({ limit: 500 }),
    pointHistory: db.prepare('SELECT * FROM point_history').all(),
    rewards: db.prepare('SELECT * FROM rewards').all(),
    redemptions: db.prepare('SELECT * FROM redemptions').all(),
    promotions: db.prepare('SELECT * FROM promotions').all(),
    activityLogs: db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 500').all(),
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="wekkers-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

app.post('/api/admin/seed-demo', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, (req, res) => {
  try {
    const rawDemoPassword = typeof req.body?.demoPassword === 'string' ? req.body.demoPassword.trim() : '';
    if (rawDemoPassword && (rawDemoPassword.length < 6 || rawDemoPassword.length > 64)) {
      return res.status(400).json({ error: 'Password akun demo opsional harus 6–64 karakter.' });
    }
    const result = seedDemoDataset({
      includeAccounts: false,
      staffPassword: rawDemoPassword || undefined,
      memberPassword: rawDemoPassword || undefined,
    });
    if (result.skipped) {
      return res.status(409).json({ error: result.reason || 'Data demo sudah ada.' });
    }
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Gagal memuat data demo.' });
  }
});

// ---------- GOOGLE APPS SCRIPT DATABASE INTEGRATION (OWNER & ADMIN) ----------

function readSettingValue(key: string): string {
  const row = db.prepare('SELECT setting_value FROM settings WHERE setting_key = ?').get(key) as
    | { setting_value: string }
    | undefined;
  return row ? row.setting_value : '';
}

function upsertSettingValue(key: string, value: string, timestamp = new Date().toISOString()) {
  db.prepare(
    `INSERT INTO settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`,
  ).run(key, value, timestamp);
}

function getAppsScriptInternalConfig() {
  const dbUrl = readSettingValue('appsScriptUrl').trim();
  const envUrl = String(process.env.APPS_SCRIPT_URL || '').trim();
  const webAppUrl = dbUrl || envUrl;

  const dbSecret = readSettingValue('appsScriptSecret').trim();
  const envSecret = String(process.env.APPS_SCRIPT_SECRET || '').trim();
  const secretToken = dbSecret || envSecret;

  const autoSync = readSettingValue('appsScriptAutoSync') === 'true';
  const lastSyncAt = readSettingValue('appsScriptLastSyncAt') || null;
  const lastSyncStatus = readSettingValue('appsScriptLastSyncStatus') || null;

  return {
    webAppUrl,
    secretToken,
    autoSync,
    lastSyncAt,
    lastSyncStatus,
  };
}

function toPublicAppsScriptConfig(): AppsScriptConfig {
  const cfg = getAppsScriptInternalConfig();
  return {
    webAppUrl: cfg.webAppUrl,
    hasSecret: Boolean(cfg.secretToken),
    autoSync: cfg.autoSync,
    lastSyncAt: cfg.lastSyncAt,
    lastSyncStatus: cfg.lastSyncStatus,
  };
}

async function callAppsScriptEndpoint<T = Record<string, any>>(
  rawUrl: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const validation = validateAppsScriptUrl(rawUrl);
  if (!validation.valid) {
    throw new Error(validation.error || 'URL Web App Google Apps Script tidak valid.');
  }

  const res = await fetch(validation.normalizedUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Google Apps Script merespons HTTP ${res.status}. Pastikan deployment Web App aktif.`);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      'Respons Google Apps Script bukan JSON valid. Pastikan Deployment Web App diatur ke "Who has access: Anyone".',
    );
  }

  if (!parsed || parsed.ok === false) {
    throw new Error(parsed?.error || 'Google Apps Script menolak permintaan.');
  }

  return parsed as T;
}

function buildAppsScriptSnapshot() {
  const settingsRows = db
    .prepare(
      "SELECT setting_key, setting_value, updated_at FROM settings WHERE setting_key NOT IN ('appsScriptSecret', 'settings_pin_hash', 'admin_pin_hash')",
    )
    .all();
  const pointSettingsRows = db.prepare('SELECT * FROM point_settings').all();
  const members = getEnrichedMembers().map((m) => ({
    id: m.id,
    member_code: m.memberCode,
    full_name: m.fullName,
    phone: m.phone,
    email: m.email || '',
    gender: m.gender || '',
    birth_date: m.birthDate || '',
    address: m.address || '',
    join_date: m.joinDate,
    member_status: m.memberStatus,
    category: m.category,
    points_balance: m.pointsBalance,
    total_transactions: m.totalTransactions,
    total_spend: m.totalSpend,
    last_transaction_date: m.lastTransactionDate || '',
    qr_token: m.qrToken,
  }));
  const products = db.prepare('SELECT * FROM products ORDER BY id ASC').all();
  const transactions = db
    .prepare(
      `SELECT t.*, m.member_code, m.full_name AS member_name
       FROM transactions t LEFT JOIN members m ON m.id = t.member_id
       ORDER BY t.id DESC LIMIT 1000`,
    )
    .all();
  const transactionItems = db.prepare('SELECT * FROM transaction_items ORDER BY id DESC LIMIT 2000').all();
  const pointHistory = db.prepare('SELECT * FROM point_history ORDER BY id DESC LIMIT 1000').all();
  const rewards = db.prepare('SELECT * FROM rewards ORDER BY id ASC').all();
  const redemptions = db.prepare('SELECT * FROM redemptions ORDER BY id DESC LIMIT 1000').all();
  const promotions = db.prepare('SELECT * FROM promotions ORDER BY id DESC').all();
  const activityLogs = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 500').all();

  return {
    Settings: settingsRows,
    PointSettings: pointSettingsRows,
    Members: members,
    Products: products,
    Transactions: transactions,
    TransactionItems: transactionItems,
    PointHistory: pointHistory,
    Rewards: rewards,
    Redemptions: redemptions,
    Promotions: promotions,
    ActivityLogs: activityLogs,
  };
}

async function pushSnapshotToAppsScript() {
  const cfg = getAppsScriptInternalConfig();
  if (!cfg.webAppUrl) {
    throw new Error('URL Web App Apps Script belum dikonfigurasi.');
  }
  if (!cfg.secretToken) {
    throw new Error('Secret Token Sync belum diisi pada Pengaturan atau variabel lingkungan server.');
  }

  const snapshot = buildAppsScriptSnapshot();
  const result = await callAppsScriptEndpoint<{
    ok: boolean;
    syncedAt?: string;
    counts?: Record<string, number>;
    message?: string;
  }>(cfg.webAppUrl, {
    action: 'sync_all',
    secretToken: cfg.secretToken,
    payload: snapshot,
  });

  const now = result.syncedAt || new Date().toISOString();
  upsertSettingValue('appsScriptLastSyncAt', now, now);
  upsertSettingValue('appsScriptLastSyncStatus', 'Berhasil sinkronisasi penuh ke Google Sheets', now);
  return {
    ok: true,
    syncedAt: now,
    counts: result.counts || {},
    message: result.message || 'Sinkronisasi ke Google Sheets berhasil.',
  };
}

function triggerAutoSyncIfEnabled(triggeredBy?: string) {
  const cfg = getAppsScriptInternalConfig();
  if (!cfg.autoSync || !cfg.webAppUrl || !cfg.secretToken) return;
  void pushSnapshotToAppsScript()
    .then(() => {
      if (triggeredBy) {
        upsertSettingValue('appsScriptLastSyncStatus', `Auto-sync berhasil (${triggeredBy})`);
      }
    })
    .catch((err: any) => {
      const msg = String(err?.message || 'Auto-sync gagal').slice(0, 140);
      upsertSettingValue('appsScriptLastSyncStatus', `Gagal: ${msg}`);
    });
}

app.get('/api/integrations/apps-script', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, (_req, res) => {
  res.json({ config: toPublicAppsScriptConfig() });
});

app.put('/api/integrations/apps-script', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  const rawUrl = String(req.body?.webAppUrl ?? '').trim();
  const rawSecret = typeof req.body?.secretToken === 'string' ? req.body.secretToken.trim() : '';
  const clearSecret = Boolean(req.body?.clearSecret);
  const autoSync = Boolean(req.body?.autoSync);
  const now = new Date().toISOString();

  if (rawUrl) {
    const check = validateAppsScriptUrl(rawUrl);
    if (!check.valid) {
      return res.status(400).json({ error: check.error || 'URL Apps Script tidak valid.' });
    }
    upsertSettingValue('appsScriptUrl', check.normalizedUrl, now);
  } else {
    upsertSettingValue('appsScriptUrl', '', now);
  }

  if (clearSecret) {
    upsertSettingValue('appsScriptSecret', '', now);
  } else if (rawSecret.length > 0) {
    if (rawSecret.length < 8) {
      return res.status(400).json({ error: 'Secret Token minimal 8 karakter.' });
    }
    upsertSettingValue('appsScriptSecret', rawSecret, now);
  }

  upsertSettingValue('appsScriptAutoSync', autoSync ? 'true' : 'false', now);
  logActivity(
    actor.id,
    actor.name,
    actor.role,
    'Konfigurasi Apps Script',
    `${actor.name} memperbarui konfigurasi integrasi Google Apps Script.`,
  );

  res.json({ config: toPublicAppsScriptConfig() });
});

app.post('/api/integrations/apps-script/test', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, async (_req, res) => {
  const cfg = getAppsScriptInternalConfig();
  if (!cfg.webAppUrl) {
    return res.status(400).json({ error: 'Masukkan dan simpan URL Web App Apps Script terlebih dahulu.' });
  }
  try {
    const result = await callAppsScriptEndpoint<{
      ok: boolean;
      spreadsheetName?: string;
      sheetsCount?: number;
      secretConfigured?: boolean;
      message?: string;
    }>(cfg.webAppUrl, {
      action: 'ping',
      secretToken: cfg.secretToken,
    });
    res.json(result);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Gagal terhubung ke Google Apps Script.' });
  }
});

app.post('/api/integrations/apps-script/sync', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, async (req: AuthenticatedRequest, res) => {
  const actor = req.authUser!;
  try {
    const result = await pushSnapshotToAppsScript();
    logActivity(
      actor.id,
      actor.name,
      actor.role,
      'Sinkronisasi Apps Script',
      `${actor.name} menyinkronkan seluruh database ke Google Sheets (${Object.keys(result.counts).length} sheet).`,
    );
    res.json({ ...result, config: toPublicAppsScriptConfig() });
  } catch (err: any) {
    const msg = err?.message || 'Gagal menyinkronkan data ke Google Sheets.';
    upsertSettingValue('appsScriptLastSyncStatus', `Gagal: ${String(msg).slice(0, 140)}`);
    res.status(502).json({ error: msg, config: toPublicAppsScriptConfig() });
  }
});

app.post('/api/integrations/apps-script/pull', requireAuth, requireRole('owner', 'admin'), requireSettingsUnlock, async (_req, res) => {
  const cfg = getAppsScriptInternalConfig();
  if (!cfg.webAppUrl || !cfg.secretToken) {
    return res.status(400).json({ error: 'Simpan URL Web App dan Secret Token sebelum memeriksa isi Google Sheets.' });
  }
  try {
    const result = await callAppsScriptEndpoint<{
      ok: boolean;
      spreadsheetName?: string;
      summary: Record<string, number>;
    }>(cfg.webAppUrl, {
      action: 'pull_all',
      secretToken: cfg.secretToken,
    });
    res.json({
      ok: true,
      spreadsheetName: result.spreadsheetName,
      summary: result.summary || {},
      message: `Data remote terbaca dari spreadsheet "${result.spreadsheetName || 'Wekkers Database'}".`,
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || 'Gagal membaca data dari Google Sheets.' });
  }
});

// ---------- SERVER STARTUP (VITE DEV / STATIC PROD) ----------

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const httpServer = http.createServer(app);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Wekker's Membership System running on http://0.0.0.0:${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export { app };
export default app;

