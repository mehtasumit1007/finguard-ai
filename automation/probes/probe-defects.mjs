// Discovery probe: records what the app ACTUALLY does. It is evidence, not a test suite.
// Needs the app running locally. Every check creates its own customers, so checks run in parallel.
import { chromium } from '@playwright/test';

const API = 'http://localhost:3001';
const UI = 'http://localhost:3000';
const PASSWORD = 'probe-pass-1';
let n = 0;

async function call(cookie, method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    /* plain-text reply */
  }
  return { status: res.status, json, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}

async function customer(balance = 100_00) {
  const username = `probe_${Date.now()}_${++n}`;
  const created = await call(null, 'POST', '/users', {
    firstName: 'Probe',
    lastName: `User${n}`,
    username,
    password: PASSWORD,
    balance,
    email: `${username}@example.test`,
    phoneNumber: '555-010-0000',
    defaultPrivacyLevel: 'private',
  });
  const { cookie } = await call(null, 'POST', '/login', { username, password: PASSWORD });
  const bank = await call(cookie, 'POST', '/bankAccounts', {
    bankName: 'Probe Bank',
    accountNumber: '123456789',
    routingNumber: '123456789',
  });
  return { id: created.json.user.id, username, cookie, bankId: bank.json.account.id };
}
const table = async (name) => (await call(null, 'GET', `/testData/${name}`)).json.results;
const balance = async (u) => (await table('users')).find((x) => x.id === u.id).balance;
const send = (from, to, amount, type = 'payment', description = 'probe') =>
  call(from.cookie, 'POST', '/transactions', {
    transactionType: type,
    receiverId: to.id,
    amount,
    description,
    privacyLevel: 'private',
  });
const respond = (who, id, requestStatus) =>
  call(who.cookie, 'PATCH', `/transactions/${id}`, { requestStatus });
const pair = (a, b) => Promise.all([customer(a), customer(b)]);

const checks = {
  async 'RULE funded'() {
    const [a, b] = await pair(10000, 0);
    await send(a, b, 35);
    const got = [await balance(a), await balance(b)];
    return [got.join() === '6500,3500', `payer/payee ${got}`];
  },
  async 'RULE exact balance'() {
    const [a, b] = await pair(5000, 0);
    const t = await send(a, b, 50);
    const w = (await table('banktransfers')).filter(
      (x) => x.transactionId === t.json.transaction.id,
    );
    return [
      w.length === 1 && w[0].amount === 0,
      `payer ${await balance(a)}, withdrawals ${JSON.stringify(w.map((x) => x.amount))}`,
    ];
  },
  async 'RULE external funding'() {
    const [a, b] = await pair(2000, 0);
    const t = await send(a, b, 50);
    const w = (await table('banktransfers')).filter(
      (x) => x.transactionId === t.json.transaction.id,
    );
    const got = [await balance(a), await balance(b), w[0]?.amount];
    return [got.join() === '0,5000,3000', `payer/payee/withdrawal ${got}`];
  },
  async 'RULE accept'() {
    const [a, b] = await pair(10000, 10000);
    const t = await send(a, b, 40, 'request');
    const pending = [await balance(a), await balance(b)];
    await respond(b, t.json.transaction.id, 'accepted');
    const got = [await balance(a), await balance(b)];
    return [
      pending.join() === '10000,10000' && got.join() === '14000,6000',
      `pending ${pending}, accepted ${got}`,
    ];
  },
  async 'RULE 50 parallel payments'() {
    const [a, b] = await pair(100000, 0);
    await Promise.all(Array.from({ length: 50 }, () => send(a, b, 1)));
    const got = [await balance(a), await balance(b)];
    return [got.join() === '95000,5000', `payer/payee ${got}`];
  },
  async 'SD-01 decline moves money'() {
    const [a, b] = await pair(10000, 10000);
    const t = await send(a, b, 40, 'request');
    const r = await respond(b, t.json.transaction.id, 'rejected');
    const got = [await balance(a), await balance(b)];
    const note = (await table('notifications'))
      .filter((x) => x.userId === a.id)
      .map((x) => x.status);
    return [
      got.join() !== '10000,10000',
      `HTTP ${r.status}; requester/payer 10000,10000 -> ${got}; requester notified: ${note}`,
    ];
  },
  async 'SD-02 repeat accept pays twice'() {
    const [a, b] = await pair(10000, 10000);
    const t = await send(a, b, 40, 'request');
    await respond(b, t.json.transaction.id, 'accepted');
    const r = await respond(b, t.json.transaction.id, 'accepted');
    const got = [await balance(a), await balance(b)];
    return [got.join() !== '14000,6000', `second PATCH HTTP ${r.status}; requester/payer ${got}`];
  },
  async 'SD-03 stranger accepts request'() {
    const [a, b] = await pair(10000, 10000);
    const c = await customer();
    const t = await send(a, b, 40, 'request');
    const r = await respond(c, t.json.transaction.id, 'accepted');
    const got = [await balance(a), await balance(b)];
    return [got.join() !== '10000,10000', `HTTP ${r.status}; requester/payer ${got}`];
  },
  async 'SD-04 negative amount'() {
    const [a, b] = await pair(10000, 10000);
    const r = await send(a, b, -50);
    const got = [await balance(a), await balance(b)];
    return [got.join() !== '10000,10000', `HTTP ${r.status}; payer/payee ${got}`];
  },
  async 'SD-05 cents dropped'() {
    const [a, b] = await pair(10000, 0);
    const r = await send(a, b, '12.50');
    return [
      r.json.transaction.amount !== 1250,
      `sent 12.50, stored ${r.json.transaction?.amount} cents`,
    ];
  },
  async 'SD-06 edit another user'() {
    const [a, b] = await pair(10000, 10000);
    const r = await call(a.cookie, 'PATCH', `/users/${b.id}`, { balance: 1 });
    return [
      (await balance(b)) !== 10000,
      `HTTP ${r.status}; victim balance 10000 -> ${await balance(b)}`,
    ];
  },
  async 'SD-07 false success in UI'() {
    const [a, b] = await pair(10000, 0);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(`${UI}/signin`);
      await page.getByLabel('Username').fill(a.username);
      await page.getByLabel('Password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Sign In' }).click();
      await page.locator('[data-test=nav-top-new-transaction]').click();
      const stored = await page.evaluate(() => Object.keys(localStorage));
      const cookies = (await page.context().cookies()).map((c) => c.name);
      await page.locator(`[data-test=user-list-item-${b.id}]`).click();
      await page.getByPlaceholder('Amount').fill('35');
      await page.getByPlaceholder('Add a note').fill('never sent');
      let aborted = 0;
      await page.route(`${API}/transactions`, (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        aborted++;
        return route.abort();
      });
      await page.locator('[data-test=transaction-create-submit-payment]').click();
      const alert = await page.locator('[data-test^=alert-bar]').textContent({ timeout: 10_000 });
      const rows = (await table('transactions')).filter((x) => x.senderId === a.id).length;
      return [
        aborted > 0 && /Submitted/.test(alert) && rows === 0,
        `POST aborted ${aborted}x; UI said "${alert}"; transactions stored: ${rows}; session: localStorage[${stored}] cookies[${cookies}]`,
      ];
    } finally {
      await browser.close();
    }
  },
  async 'SD-08 duplicate username'() {
    const a = await customer();
    const r = await call(null, 'POST', '/users', {
      firstName: 'Dup',
      lastName: 'User',
      username: a.username,
      password: PASSWORD,
    });
    const c = (await table('users')).filter((x) => x.username === a.username).length;
    return [c > 1, `HTTP ${r.status}; users with this name: ${c}`];
  },
  async 'SD-09 public feed gap'() {
    const { cookie } = await call(null, 'POST', '/login', {
      username: 'Heath93',
      password: 's3cret',
    });
    const ids = async (q) =>
      (await call(cookie, 'GET', `/transactions/public?${q}`)).json.results.map((x) => x.id);
    const [big, p1, p2] = await Promise.all([
      ids('page=1&limit=50'),
      ids('page=1&limit=10'),
      ids('page=2&limit=10'),
    ]);
    const seen = new Set([...p1, ...p2]);
    const missing = big.slice(5, 20).filter((id) => !seen.has(id));
    return [missing.length > 0, `${missing.length} public items on neither page 1 nor page 2`];
  },
  async 'SD-10 private in contacts feed'() {
    const [a, b] = await pair(10000, 0);
    const viewer = await customer();
    await call(viewer.cookie, 'POST', '/contacts', { contactUserId: a.id });
    const t = await send(a, b, 5);
    const feed = (await call(viewer.cookie, 'GET', '/transactions/contacts')).json.results;
    const hit = feed.find((x) => x.id === t.json.transaction.id);
    return [Boolean(hit), hit ? `viewer sees a "${hit.privacyLevel}" payment` : 'not visible'];
  },
  async 'SD-11 password hash returned'() {
    const a = await customer();
    const list = (await call(a.cookie, 'GET', '/users')).json.results;
    const c = list.filter((x) => x.password?.startsWith('$2')).length;
    return [c > 0, `GET /users returned ${c > 0 ? 'bcrypt hashes for other users' : 'no hashes'}`];
  },
  async 'SD-12 other user bank account'() {
    const [a, b] = await pair(0, 0);
    const read = await call(a.cookie, 'GET', `/bankAccounts/${b.bankId}`);
    const del = await call(a.cookie, 'DELETE', `/bankAccounts/${b.bankId}`);
    const row = (await table('bankaccounts')).find((x) => x.id === b.bankId);
    return [
      read.json?.account?.id === b.bankId && row.isDeleted,
      `read HTTP ${read.status}; delete HTTP ${del.status}; isDeleted=${row.isDeleted}`,
    ];
  },
};

const results = await Promise.all(
  Object.entries(checks).map(async ([name, run]) => {
    try {
      const [yes, detail] = await run();
      return [name, yes ? 'CONFIRMED' : 'NOT CONFIRMED', detail];
    } catch (e) {
      return [name, 'PROBE ERROR', String(e.message).split('\n')[0]];
    }
  }),
);
for (const [name, verdict, detail] of results)
  console.log(`${verdict.padEnd(14)} ${name.padEnd(32)} ${detail}`);
process.exitCode = results.some((r) => r[1] === 'PROBE ERROR') ? 1 : 0;
