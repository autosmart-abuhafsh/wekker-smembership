import crypto from 'node:crypto';
import { db } from './db.ts';
import {
  classifyMemberCategory,
  type MemberCategoryThresholds,
  type PointSettingsRule,
} from '../src/shared/loyalty.ts';
import type {
  BusinessSettings,
  MemberRecord,
  TransactionItemRecord,
  TransactionRecord,
} from '../src/types.ts';

export function getBusinessSettings(): BusinessSettings {
  const rows = db.prepare('SELECT setting_key, setting_value FROM settings').all() as {
    setting_key: string;
    setting_value: string;
  }[];
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.setting_key] = r.setting_value;
  }
  return {
    businessName: map.businessName || "Special Ayam Kremes Rempah Wekker's",
    brandName: map.brandName || "Wekker's Lunch Box",
    tagline: map.tagline || 'Ayamnya Lembut Rempahnya Melimpah!',
    establishedYear: map.establishedYear || '2017',
    address: map.address || 'Jl. Jend. Sudirman, Pemalang, Jawa Tengah',
    city: map.city || 'Pemalang, Jawa Tengah',
    whatsapp: map.whatsapp || '0812-2800-2017',
    instagram: map.instagram || '@wekkers.pemalang',
    openHours: map.openHours || 'Setiap Hari · 09.00 – 21.00 WIB',
    newMemberDays: Number(map.newMemberDays || 30),
    activeDays: Number(map.activeDays || 60),
    loyalMinTransactions: Number(map.loyalMinTransactions || 5),
    loyalMinSpend: Number(map.loyalMinSpend || 250000),
  };
}

export function getPointSettings(): PointSettingsRule {
  const row = db.prepare('SELECT * FROM point_settings WHERE id = 1').get() as {
    minimum_purchase: number;
    point_base_amount: number;
    point_value: number;
    max_points_per_tx: number;
    calculation_rule: 'after_discount' | 'before_discount';
    active_status: number;
  };
  return {
    minimumPurchase: row.minimum_purchase,
    pointBaseAmount: row.point_base_amount,
    pointValue: row.point_value,
    maxPointsPerTx: row.max_points_per_tx,
    calculationRule: row.calculation_rule,
    activeStatus: Boolean(row.active_status),
  };
}

export function getEnrichedMembers(thresholds?: MemberCategoryThresholds): MemberRecord[] {
  const settings = thresholds || getBusinessSettings();
  const rows = db
    .prepare(
      `
      SELECT
        m.*,
        COALESCE(SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END), 0) AS total_transactions,
        COALESCE(SUM(CASE WHEN t.status = 'completed' THEN t.total ELSE 0 END), 0) AS total_spend,
        MAX(CASE WHEN t.status = 'completed' THEN t.transaction_date ELSE NULL END) AS last_tx_date
      FROM members m
      LEFT JOIN transactions t ON t.member_id = m.id
      GROUP BY m.id
      ORDER BY m.id DESC
    `,
    )
    .all() as Array<{
    id: number;
    member_code: string;
    user_id: number | null;
    full_name: string;
    phone: string;
    email: string | null;
    gender: string | null;
    birth_date: string | null;
    address: string | null;
    join_date: string;
    member_status: 'active' | 'inactive';
    qr_token: string;
    points_balance: number;
    total_transactions: number;
    total_spend: number;
    last_tx_date: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    memberCode: r.member_code,
    userId: r.user_id,
    fullName: r.full_name,
    phone: r.phone,
    email: r.email,
    gender: r.gender,
    birthDate: r.birth_date,
    address: r.address,
    joinDate: r.join_date,
    memberStatus: r.member_status,
    qrToken: r.qr_token,
    pointsBalance: r.points_balance,
    totalTransactions: r.total_transactions,
    totalSpend: r.total_spend,
    lastTransactionDate: r.last_tx_date,
    category: classifyMemberCategory(
      {
        joinDate: r.join_date,
        totalTransactions: r.total_transactions,
        totalSpend: r.total_spend,
        lastTransactionDate: r.last_tx_date,
        memberStatus: r.member_status,
      },
      {
        newMemberDays: settings.newMemberDays,
        activeDays: settings.activeDays,
        loyalMinTransactions: settings.loyalMinTransactions,
        loyalMinSpend: settings.loyalMinSpend,
      },
    ),
  }));
}

export function getMemberByIdEnriched(memberId: number): MemberRecord | null {
  const all = getEnrichedMembers();
  return all.find((m) => m.id === memberId) || null;
}

export function getTransactionsWithItems(options?: {
  memberId?: number;
  startDate?: string;
  endDate?: string;
  search?: string;
  limit?: number;
}): TransactionRecord[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (options?.memberId) {
    conditions.push('t.member_id = ?');
    params.push(options.memberId);
  }
  if (options?.startDate) {
    conditions.push('date(t.transaction_date) >= date(?)');
    params.push(options.startDate);
  }
  if (options?.endDate) {
    conditions.push('date(t.transaction_date) <= date(?)');
    params.push(options.endDate);
  }
  if (options?.search) {
    const like = `%${options.search.trim()}%`;
    conditions.push('(t.transaction_code LIKE ? OR m.full_name LIKE ? OR m.member_code LIKE ? OR t.cashier_name LIKE ?)');
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limitClause = options?.limit ? `LIMIT ${Math.max(1, Math.min(500, options.limit))}` : 'LIMIT 300';

  const txRows = db
    .prepare(
      `
      SELECT t.*, m.member_code, m.full_name AS member_name
      FROM transactions t
      LEFT JOIN members m ON m.id = t.member_id
      ${whereClause}
      ORDER BY t.transaction_date DESC, t.id DESC
      ${limitClause}
    `,
    )
    .all(...params) as Array<{
    id: number;
    transaction_code: string;
    member_id: number | null;
    member_code: string | null;
    member_name: string | null;
    cashier_id: number;
    cashier_name: string;
    transaction_date: string;
    subtotal: number;
    discount: number;
    total: number;
    payment_method: TransactionRecord['paymentMethod'];
    status: TransactionRecord['status'];
    notes: string | null;
    cancel_reason: string | null;
    points_awarded: number;
  }>;

  if (txRows.length === 0) return [];

  const ids = txRows.map((t) => t.id);
  const placeholders = ids.map(() => '?').join(',');
  const itemRows = db
    .prepare(`SELECT * FROM transaction_items WHERE transaction_id IN (${placeholders}) ORDER BY id ASC`)
    .all(...ids) as Array<{
    id: number;
    transaction_id: number;
    product_id: number | null;
    product_name: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }>;

  const itemMap = new Map<number, TransactionItemRecord[]>();
  for (const item of itemRows) {
    const list = itemMap.get(item.transaction_id) || [];
    list.push({
      id: item.id,
      transactionId: item.transaction_id,
      productId: item.product_id,
      productName: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      subtotal: item.subtotal,
    });
    itemMap.set(item.transaction_id, list);
  }

  return txRows.map((t) => ({
    id: t.id,
    transactionCode: t.transaction_code,
    memberId: t.member_id,
    memberCode: t.member_code,
    memberName: t.member_name,
    cashierId: t.cashier_id,
    cashierName: t.cashier_name,
    transactionDate: t.transaction_date,
    subtotal: t.subtotal,
    discount: t.discount,
    total: t.total,
    paymentMethod: t.payment_method,
    status: t.status,
    notes: t.notes,
    cancelReason: t.cancel_reason,
    pointsAwarded: t.points_awarded,
    items: itemMap.get(t.id) || [],
  }));
}

export function nextQrToken(): string {
  return `WKRQR_${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

export function nextRandomSuffix(): string {
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}
