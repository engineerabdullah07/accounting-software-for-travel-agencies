import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const folder = mkdtempSync(join(tmpdir(), 'travel-sec-'));
const dbPath = join(folder, 'sec.sqlite');
let proc;
let origin;

async function start() {
  proc = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const result = await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => {
      throw new Error('Server exited before ready');
    }),
  ]);
  const port = result[0].toString().match(/localhost:(\d+)/)[1];
  origin = `http://127.0.0.1:${port}`;
}

async function stop() {
  if (proc?.exitCode === null && !proc.signalCode) {
    const ended = once(proc, 'exit');
    proc.kill();
    await ended;
  }
}

const SQL_METACHARS = [
  "admin' OR '1'='1' --",
  "' OR 1=1--",
  "'; DROP TABLE users; --",
  '" OR ""="',
];

try {
  await start();

  await test('Security headers are present and X-Powered-By is hidden', async () => {
    const res = await fetch(`${origin}/api/health`, { headers: { Connection: 'close' } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.match(res.headers.get('strict-transport-security') || '', /max-age=31536000/);
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(res.headers.get('permissions-policy'));
    assert.match(res.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  });

  await test('CORS denies untrusted external origins and allows configured production origin', async () => {
    const bad = await fetch(`${origin}/api/health`, {
      headers: { Origin: 'https://untrusted.example', Connection: 'close' },
    });
    assert.equal(bad.headers.get('access-control-allow-origin'), null);

    const good = await fetch(`${origin}/api/health`, {
      headers: { Origin: 'https://travel.abdullahailab.com', Connection: 'close' },
    });
    assert.equal(good.headers.get('access-control-allow-origin'), 'https://travel.abdullahailab.com');
  });

  await test('Protected endpoints reject missing, malformed, and alg=none JWT tokens with 401', async () => {
    for (const path of ['/api/bootstrap', '/api/users', '/api/search?q=test']) {
      const noAuth = await fetch(`${origin}${path}`, { headers: { Connection: 'close' } });
      assert.equal(noAuth.status, 401);
    }

    const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const fakeBody = Buffer.from(JSON.stringify({ sub: 'usr-admin', role: 'ADMIN' })).toString('base64url');
    const forged = await fetch(`${origin}/api/bootstrap`, {
      headers: { Authorization: `Bearer ${fakeHeader}.${fakeBody}.`, Connection: 'close' },
    });
    assert.equal(forged.status, 401);
  });

  await test('SQL metacharacters on login, tracker, and booking never bypass auth or break queries', async () => {
    for (const sample of SQL_METACHARS) {
      const loginRes = await fetch(`${origin}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Connection: 'close' },
        body: JSON.stringify({ username: sample, password: sample }),
      });
      assert.equal(loginRes.status, 401);

      const trackRes = await fetch(
        `${origin}/api/portal/track?` + new URLSearchParams({ bookingNumber: sample, phone: '03000000000' }),
        { headers: { Connection: 'close' } },
      );
      assert.equal(trackRes.status, 404);
    }

    // Store metacharacters literally via parameterized INSERT in booking
    const bookRes = await fetch(`${origin}/api/portal/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      body: JSON.stringify({
        customerName: "O'Connor -- Literal",
        phone: '0311-555-7777',
        adults: 1,
        children: 0,
        infants: 0,
        packageId: 'pkg-4',
        notes: "Test ' OR '1'='1' -- note",
      }),
    });
    assert.equal(bookRes.status, 200);
    const booked = await bookRes.json();
    assert.ok(booked.bookingNumber);
  });

  await test('Login endpoint enforces brute-force rate limit (429 Too Many Requests)', async () => {
    let saw429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await fetch(`${origin}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Connection: 'close' },
        body: JSON.stringify({ username: 'nobody', password: 'wrong' }),
      });
      if (res.status === 429) {
        saw429 = true;
        assert.ok(res.headers.get('retry-after'));
        break;
      }
    }
    assert.equal(saw429, true, 'Expected 429 Too Many Requests after exceeding login rate limit');
  });
} finally {
  await stop();
  rmSync(folder, { recursive: true, force: true });
}
