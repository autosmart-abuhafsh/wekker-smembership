import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMemberCardPdfFilename,
  calculateEarnedPoints,
  classifyMemberCategory,
  computeTransactionTotals,
  escapeCsvCell,
  generateMemberCode,
  generateRedemptionCode,
  generateTransactionCode,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
  resolveRelativeAssetPath,
  validateAppsScriptUrl,
} from './loyalty.ts';

test('computeTransactionTotals computes line subtotals and clamps discount', () => {
  const res = computeTransactionTotals(
    [
      { quantity: 2, unitPrice: 28000 },
      { quantity: 1, unitPrice: 6000 },
    ],
    10000,
  );
  assert.equal(res.subtotal, 62000);
  assert.equal(res.discount, 10000);
  assert.equal(res.total, 52000);

  const clamped = computeTransactionTotals([{ quantity: 1, unitPrice: 20000 }], 50000);
  assert.equal(clamped.discount, 20000);
  assert.equal(clamped.total, 0);
});

test('calculateEarnedPoints follows default Rp25.000 = 1 point and respects rules', () => {
  const baseRule = {
    minimumPurchase: 25000,
    pointBaseAmount: 25000,
    pointValue: 1,
    maxPointsPerTx: 50,
    calculationRule: 'after_discount' as const,
    activeStatus: true,
  };

  assert.equal(calculateEarnedPoints({ subtotal: 24999, discount: 0, status: 'completed' }, baseRule), 0);
  assert.equal(calculateEarnedPoints({ subtotal: 25000, discount: 0, status: 'completed' }, baseRule), 1);
  assert.equal(calculateEarnedPoints({ subtotal: 50000, discount: 0, status: 'completed' }, baseRule), 2);
  assert.equal(calculateEarnedPoints({ subtotal: 75000, discount: 0, status: 'completed' }, baseRule), 3);
  assert.equal(calculateEarnedPoints({ subtotal: 100000, discount: 0, status: 'completed' }, baseRule), 4);
  assert.equal(calculateEarnedPoints({ subtotal: 100000, discount: 30000, status: 'completed' }, baseRule), 2);
  assert.equal(
    calculateEarnedPoints(
      { subtotal: 100000, discount: 30000, status: 'completed' },
      { ...baseRule, calculationRule: 'before_discount' },
    ),
    4,
  );
  assert.equal(calculateEarnedPoints({ subtotal: 100000, discount: 0, status: 'cancelled' }, baseRule), 0);
  assert.equal(
    calculateEarnedPoints({ subtotal: 100000, discount: 0, status: 'completed' }, { ...baseRule, activeStatus: false }),
    0,
  );
  assert.equal(calculateEarnedPoints({ subtotal: 5000000, discount: 0, status: 'completed' }, baseRule), 50);
});

test('classifyMemberCategory classifies new, active, loyal, and inactive members', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  assert.equal(
    classifyMemberCategory(
      {
        joinDate: '2026-12-01T12:00:00Z',
        totalTransactions: 1,
        totalSpend: 35000,
        lastTransactionDate: '2026-12-01T12:00:00Z',
        memberStatus: 'active',
      },
      undefined,
      now,
    ),
    'new',
  );
  assert.equal(
    classifyMemberCategory(
      {
        joinDate: '2026-08-01T12:00:00Z',
        totalTransactions: 6,
        totalSpend: 300000,
        lastTransactionDate: '2026-11-28T12:00:00Z',
        memberStatus: 'active',
      },
      undefined,
      now,
    ),
    'loyal',
  );
  assert.equal(
    classifyMemberCategory(
      {
        joinDate: '2026-09-01T12:00:00Z',
        totalTransactions: 2,
        totalSpend: 70000,
        lastTransactionDate: '2026-11-20T12:00:00Z',
        memberStatus: 'active',
      },
      undefined,
      now,
    ),
    'active',
  );
  assert.equal(
    classifyMemberCategory(
      {
        joinDate: '2026-01-01T12:00:00Z',
        totalTransactions: 1,
        totalSpend: 35000,
        lastTransactionDate: '2026-02-01T12:00:00Z',
        memberStatus: 'active',
      },
      undefined,
      now,
    ),
    'inactive',
  );
});

test('phone normalization and validation handles Indonesian mobile numbers', () => {
  assert.equal(normalizeIndonesianPhone('+62 812-3456-7890'), '081234567890');
  assert.equal(isValidIndonesianPhone('+62 812-3456-7890'), true);
  assert.equal(isValidIndonesianPhone('085612345678'), true);
  assert.equal(isValidIndonesianPhone('12345'), false);
});

test('code generators and CSV formula escaping work deterministically', () => {
  assert.equal(generateMemberCode(2026, 7), 'WKR-2026-0007');
  assert.equal(generateTransactionCode('2026-12-05T08:00:00Z', 12), 'TRX-20261205-0012');
  assert.equal(generateRedemptionCode(3, 'ab9z'), 'RDM-0003-AB9Z');
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('Ayam, Kremes'), '"Ayam, Kremes"');
});

test('validateAppsScriptUrl enforces strict HTTPS allowlist for Google Apps Script hosts', () => {
  const validExec = validateAppsScriptUrl('https://script.google.com/macros/s/AKfycbx1234567890/exec');
  assert.equal(validExec.valid, true);
  assert.equal(validExec.normalizedUrl, 'https://script.google.com/macros/s/AKfycbx1234567890/exec');

  const validDomainExec = validateAppsScriptUrl('https://script.google.com/a/macros/wekkers.id/s/AKfycbx123/exec');
  assert.equal(validDomainExec.valid, true);

  const validUserContent = validateAppsScriptUrl('https://script.googleusercontent.com/macros/echo?user_content_key=abc');
  assert.equal(validUserContent.valid, true);

  assert.equal(validateAppsScriptUrl('').valid, false);
  assert.equal(validateAppsScriptUrl('not-a-url').valid, false);
  assert.equal(validateAppsScriptUrl('http://script.google.com/macros/s/AKfycbx/exec').valid, false);
  assert.equal(validateAppsScriptUrl('https://localhost:3000/macros/s/1/exec').valid, false);
  assert.equal(validateAppsScriptUrl('https://127.0.0.1/macros/s/1/exec').valid, false);
  assert.equal(validateAppsScriptUrl('https://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateAppsScriptUrl('https://evil.example.com/macros/s/1/exec').valid, false);
  assert.equal(validateAppsScriptUrl('https://script.google.com/home').valid, false);
});

test('buildMemberCardPdfFilename sanitizes member codes cleanly', () => {
  assert.equal(buildMemberCardPdfFilename('WKR-2026-0004'), 'Kartu-Member-WKR-2026-0004.pdf');
  assert.equal(buildMemberCardPdfFilename(' wkr 2026/001 '), 'Kartu-Member-WKR-2026-001.pdf');
  assert.equal(buildMemberCardPdfFilename(''), 'Kartu-Member-MEMBER.pdf');
});

test('resolveRelativeAssetPath safely resolves paths for GitHub Pages subpaths and relative bases', () => {
  assert.equal(
    resolveRelativeAssetPath('/assets/aistudio/logo.jpeg', './'),
    './assets/aistudio/logo.jpeg',
  );
  assert.equal(
    resolveRelativeAssetPath('/src/assets/images/menu.jpg', '/wekker-smembership/'),
    '/wekker-smembership/src/assets/images/menu.jpg',
  );
  assert.equal(resolveRelativeAssetPath('https://cdn.example.com/a.png', './'), 'https://cdn.example.com/a.png');
  assert.equal(resolveRelativeAssetPath('data:image/png;base64,abc', './'), 'data:image/png;base64,abc');
  assert.equal(resolveRelativeAssetPath('', './'), '');
});
