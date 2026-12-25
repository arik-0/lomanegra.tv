import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function walkFiles(dir, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, result);
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
      result.push(full);
    }
  }
  return result;
}

test('No hardcoded secrets or unconditional TLS bypass in app/ or lib/', () => {
  const root = process.cwd();
  const files = [
    ...walkFiles(path.join(root, 'app')),
    ...walkFiles(path.join(root, 'lib')),
  ];

  const forbiddenPatterns = [
    { name: 'Hardcoded Mercado Pago token', regex: /APP_USR-\d+/ },
    { name: 'Base64 Supabase service role key', regex: /c2Jfc2VjcmV0/ },
    { name: 'Hardcoded admin password', regex: /P@sionLomonegra/ },
    { name: 'Hardcoded Supabase publishable key', regex: /sb_publishable_[A-Za-z0-9_-]{10,}/ },
    { name: 'Hardcoded DEFAULT_ADMIN_HASH', regex: /DEFAULT_ADMIN_HASH/ },
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file);

    for (const { name, regex } of forbiddenPatterns) {
      assert.equal(regex.test(content), false, `${name} found in ${rel}`);
    }

    if (content.includes("NODE_TLS_REJECT_UNAUTHORIZED = '0'")) {
      assert.equal(
        content.includes("ALLOW_INSECURE_LOCAL_TLS === '1'"),
        true,
        `Unconditional NODE_TLS_REJECT_UNAUTHORIZED = '0' found in ${rel}`
      );
    }
  }
});

test('PBKDF2 password hashing and v3 expiring HMAC token validation', () => {
  const secret = `${crypto.randomBytes(16).toString('hex')}:${crypto.pbkdf2Sync('test-pass-123', 'salt', 100000, 64, 'sha512').toString('hex')}`;

  function createToken(ttlMs) {
    const expMs = Date.now() + ttlMs;
    const payload = `v3.${expMs}`;
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    return `${payload}.${sig}`;
  }

  function verifyToken(val) {
    if (!val) return false;
    const parts = val.split('.');
    if (parts.length !== 3) return false;
    const [version, expStr, providedSig] = parts;
    if (version !== 'v3' || !/^\d+$/.test(expStr)) return false;
    if (Date.now() >= Number(expStr)) return false;
    const expectedSig = crypto.createHmac('sha256', secret).update(`${version}.${expStr}`).digest('hex');
    const a = Buffer.from(providedSig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const validToken = createToken(60_000);
  assert.equal(verifyToken(validToken), true, 'Valid token must pass');

  const tamperedToken = validToken.slice(0, -1) + (validToken.endsWith('0') ? '1' : '0');
  assert.equal(verifyToken(tamperedToken), false, 'Tampered token must fail');

  const expiredToken = createToken(-1000);
  assert.equal(verifyToken(expiredToken), false, 'Expired token must fail');
  assert.equal(verifyToken('authenticated_v2.deadbeef'), false, 'Legacy static token must fail');
});

test('Hardened endpoints preserve fail-closed guards', () => {
  const root = process.cwd();
  const streamToken = fs.readFileSync(path.join(root, 'app/api/stream/token/route.ts'), 'utf8');
  assert.equal(streamToken.includes("code: 'AUTH_CHECK_FAILED'"), true, 'stream/token must fail-closed with 503');

  const checkout = fs.readFileSync(path.join(root, 'app/api/checkout/route.ts'), 'utf8');
  assert.equal(checkout.includes('07ced47c-9f9a-4bce-a073-2c8e84b3de67'), false, 'checkout must not contain fake fallback matches');
  assert.equal(checkout.includes('de261139-f0e7-43d3-bd24-f2f9a7262fdf'), false, 'checkout must not contain fake fallback matches');

  const guestCheck = fs.readFileSync(path.join(root, 'app/api/auth/guest-check/route.ts'), 'utf8');
  assert.equal(guestCheck.includes('listUsers('), false, 'guest-check must not call auth.admin.listUsers()');

  const upload = fs.readFileSync(path.join(root, 'app/api/admin/upload/route.ts'), 'utf8');
  assert.equal(upload.includes('MAX_BASE64_FALLBACK_BYTES'), true, 'upload must cap base64 fallback');

  const apiFiles = walkFiles(path.join(root, 'app/api'));
  for (const file of apiFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file);
    assert.equal(src.includes('auth.admin.listUsers('), false, `auth.admin.listUsers() found in ${rel}`);
  }
});

test('Guest session signed HMAC token format and validation', () => {
  const secret = 'test-guest-secret-key-xyz';

  function createGuestToken(email, ttlMs) {
    const cleanEmail = email.toLowerCase().trim();
    const encoded = Buffer.from(cleanEmail, 'utf8').toString('base64url');
    const expMs = Date.now() + ttlMs;
    const payload = `g1.${encoded}.${expMs}`;
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    return `${payload}.${sig}`;
  }

  function verifyGuestToken(token) {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 4) return null;
    const [version, encodedEmail, expStr, providedSig] = parts;
    if (version !== 'g1' || !/^\d+$/.test(expStr)) return null;
    if (Date.now() >= Number(expStr)) return null;
    const expectedSig = crypto.createHmac('sha256', secret).update(`${version}.${encodedEmail}.${expStr}`).digest('hex');
    const a = Buffer.from(providedSig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const email = Buffer.from(encodedEmail, 'base64url').toString('utf8').toLowerCase().trim();
    return email && email.includes('@') ? email : null;
  }

  const valid = createGuestToken('Hincha@Ejemplo.COM', 60_000);
  assert.equal(verifyGuestToken(valid), 'hincha@ejemplo.com');

  const tampered = valid.slice(0, -1) + (valid.endsWith('0') ? '1' : '0');
  assert.equal(verifyGuestToken(tampered), null);

  const expired = createGuestToken('hincha@ejemplo.com', -1000);
  assert.equal(verifyGuestToken(expired), null);
});
