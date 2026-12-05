export interface PointSettingsRule {
  minimumPurchase: number;
  pointBaseAmount: number;
  pointValue: number;
  maxPointsPerTx: number;
  calculationRule: 'after_discount' | 'before_discount';
  activeStatus: boolean;
}

export interface TransactionCalcInput {
  subtotal: number;
  discount: number;
  status: 'completed' | 'cancelled';
}

export interface LineItemInput {
  quantity: number;
  unitPrice: number;
}

export interface MemberCategoryThresholds {
  newMemberDays: number;
  activeDays: number;
  loyalMinTransactions: number;
  loyalMinSpend: number;
}

export type MemberCategory = 'new' | 'active' | 'loyal' | 'inactive';

export function computeTransactionTotals(items: LineItemInput[], discountInput: number) {
  const safeItems = items.map((item) => {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const unitPrice = Math.max(0, Math.round(Number(item.unitPrice) || 0));
    return {
      quantity: qty,
      unitPrice,
      subtotal: qty * unitPrice,
    };
  });
  const subtotal = safeItems.reduce((sum, item) => sum + item.subtotal, 0);
  const rawDiscount = Math.max(0, Math.round(Number(discountInput) || 0));
  const discount = Math.min(rawDiscount, subtotal);
  const total = Math.max(0, subtotal - discount);
  return {
    items: safeItems,
    subtotal,
    discount,
    total,
  };
}

export function calculateEarnedPoints(
  tx: TransactionCalcInput,
  settings: PointSettingsRule,
): number {
  if (!settings.activeStatus || tx.status === 'cancelled') {
    return 0;
  }
  const baseAmount =
    settings.calculationRule === 'before_discount'
      ? Math.max(0, tx.subtotal)
      : Math.max(0, tx.subtotal - tx.discount);

  if (baseAmount < settings.minimumPurchase || settings.pointBaseAmount <= 0 || settings.pointValue <= 0) {
    return 0;
  }

  const multiples = Math.floor(baseAmount / settings.pointBaseAmount);
  const rawPoints = multiples * settings.pointValue;

  if (settings.maxPointsPerTx > 0) {
    return Math.min(rawPoints, settings.maxPointsPerTx);
  }
  return rawPoints;
}

export function classifyMemberCategory(
  input: {
    joinDate: string;
    totalTransactions: number;
    totalSpend: number;
    lastTransactionDate?: string | null;
    memberStatus: 'active' | 'inactive';
  },
  thresholds: MemberCategoryThresholds = {
    newMemberDays: 30,
    activeDays: 60,
    loyalMinTransactions: 5,
    loyalMinSpend: 250000,
  },
  now: Date = new Date(),
): MemberCategory {
  if (input.memberStatus === 'inactive') {
    return 'inactive';
  }
  const msPerDay = 1000 * 60 * 60 * 24;
  const joinedAt = new Date(input.joinDate);
  const daysSinceJoin = Number.isNaN(joinedAt.getTime())
    ? 999
    : Math.max(0, (now.getTime() - joinedAt.getTime()) / msPerDay);

  const lastTxAt = input.lastTransactionDate ? new Date(input.lastTransactionDate) : null;
  const daysSinceLastTx =
    lastTxAt && !Number.isNaN(lastTxAt.getTime())
      ? Math.max(0, (now.getTime() - lastTxAt.getTime()) / msPerDay)
      : null;

  if (
    input.totalTransactions >= thresholds.loyalMinTransactions ||
    input.totalSpend >= thresholds.loyalMinSpend
  ) {
    if (daysSinceLastTx === null || daysSinceLastTx <= thresholds.activeDays * 2) {
      return 'loyal';
    }
  }

  if (daysSinceJoin <= thresholds.newMemberDays && input.totalTransactions <= 1) {
    return 'new';
  }

  if (daysSinceLastTx !== null && daysSinceLastTx <= thresholds.activeDays) {
    return 'active';
  }

  if (daysSinceJoin <= thresholds.activeDays && input.totalTransactions === 0) {
    return 'new';
  }

  return 'inactive';
}

export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) {
    return '0' + digits.slice(2);
  }
  if (digits.startsWith('8')) {
    return '0' + digits;
  }
  return digits;
}

export function isValidIndonesianPhone(raw: string): boolean {
  const normalized = normalizeIndonesianPhone(raw);
  return /^08[1-9][0-9]{7,12}$/.test(normalized);
}

export function generateMemberCode(year: number, sequence: number): string {
  return `WKR-${year}-${String(Math.max(1, sequence)).padStart(4, '0')}`;
}

export function generateTransactionCode(dateIso: string, sequence: number): string {
  const compact = dateIso.slice(0, 10).replace(/-/g, '');
  return `TRX-${compact}-${String(Math.max(1, sequence)).padStart(4, '0')}`;
}

export function generateRedemptionCode(sequence: number, suffix: string): string {
  const cleanSuffix = suffix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4).padEnd(4, 'X');
  return `RDM-${String(Math.max(1, sequence)).padStart(4, '0')}-${cleanSuffix}`;
}

export function formatRupiah(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDateID(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeID(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

const ALLOWED_APPS_SCRIPT_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

export function validateAppsScriptUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
} {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: '', error: 'URL Web App Apps Script tidak boleh kosong.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalizedUrl: '', error: 'Format URL Apps Script tidak valid.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URL Apps Script wajib menggunakan protokol HTTPS.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_APPS_SCRIPT_HOSTS.has(host)) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Host URL harus berasal dari script.google.com atau script.googleusercontent.com.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URL Apps Script tidak boleh menyertakan kredensial pada alamat.',
    };
  }

  if (host === 'script.google.com' && !parsed.pathname.includes('/macros/')) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Gunakan URL Deployment Web App (/macros/s/.../exec) dari Google Apps Script.',
    };
  }

  parsed.hash = '';
  return { valid: true, normalizedUrl: parsed.toString() };
}

export function buildMemberCardPdfFilename(memberCode: string): string {
  const safeCode =
    String(memberCode || 'MEMBER')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'MEMBER';
  return `Kartu-Member-${safeCode}.pdf`;
}

export function resolveRelativeAssetPath(assetPath: string, baseUrl = './'): string {
  const clean = String(assetPath || '').trim();
  if (!clean) return '';
  if (/^(https?:\/\/|data:|blob:)/i.test(clean)) {
    return clean;
  }
  const normalizedPath = clean.replace(/^(\.\/|\/)+/, '');
  const normalizedBase = baseUrl ? (baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`) : './';
  return `${normalizedBase}${normalizedPath}`;
}
