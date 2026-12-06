import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  signAdminUnlockToken,
  signSettingsUnlockToken,
  verifyAdminUnlockToken,
  verifyConstantTimeText,
  verifyPassword,
  verifySettingsUnlockToken,
} from './auth.ts';

test('settings unlock tokens bind to the verified staff uid and expire properly', () => {
  const token = signSettingsUnlockToken(42, 60_000);
  assert.equal(verifySettingsUnlockToken(token, 42), true);
  assert.equal(verifySettingsUnlockToken(token, 99), false);
  assert.equal(verifySettingsUnlockToken('tampered.token', 42), false);
  assert.equal(verifyAdminUnlockToken(token, 42), false);

  const expiredToken = signSettingsUnlockToken(42, -1000);
  assert.equal(verifySettingsUnlockToken(expiredToken, 42), false);
});

test('admin unlock tokens bind to owner uid, expire, and reject settings tokens', () => {
  const adminToken = signAdminUnlockToken(7, 60_000);
  assert.equal(verifyAdminUnlockToken(adminToken, 7), true);
  assert.equal(verifyAdminUnlockToken(adminToken, 8), false);
  assert.equal(verifySettingsUnlockToken(adminToken, 7), false);

  const expiredToken = signAdminUnlockToken(7, -1000);
  assert.equal(verifyAdminUnlockToken(expiredToken, 7), false);
});

test('scrypt password hashing and constant-time comparison verify accurately', () => {
  const hashed = hashPassword('wekkers-test-secret');
  assert.equal(verifyPassword('wekkers-test-secret', hashed), true);
  assert.equal(verifyPassword('wrong-secret', hashed), false);
  assert.equal(verifyConstantTimeText('abc123', 'abc123'), true);
  assert.equal(verifyConstantTimeText('abc123', 'abc124'), false);
  assert.equal(verifyConstantTimeText('', ''), false);
});

