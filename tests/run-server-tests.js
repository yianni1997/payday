// Tests for the Payday server's live balances. No network and no Google: Plaid and Firebase are faked.
// Run with:  node tests/run-server-tests.js
const Module = require('module');
let pass = 0, fail = 0;
const eq = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) pass++; else { fail++; console.log('✗ ' + name + '\n   got:  ' + a + '\n   want: ' + b); } };

process.env.ALLOWED_ORIGIN = 'https://me.github.io'; process.env.ALLOWED_EMAIL = 'me@example.com';
process.env.PLAID_CLIENT_ID = 'cid'; process.env.PLAID_SECRET = 'sec'; process.env.CRON_SECRET = 'crons';
let handler;
const items = [
  { uid: 'u1', itemId: 'i1', institution: 'Chase', accessToken: 'tokLive' },
  { uid: 'u1', itemId: 'i2', institution: 'PayPal', accessToken: 'tokNoLive' },
  { uid: 'u1', itemId: 'i3', institution: 'Broken', accessToken: 'tokBad' }];
const docRef = () => ({ get: async () => ({ exists: false, data: () => undefined }), set: async () => {}, delete: async () => {}, collection: () => colRef('') });
const colRef = name => ({
  where: () => ({ get: async () => ({ docs: name === 'plaidItems' ? items.map(d => ({ id: d.itemId, data: () => d })) : [] }) }),
  doc: docRef, get: async () => ({ docs: [] }) });
const fakeAdmin = { initializeApp() {}, firestore: Object.assign(() => ({ collection: colRef }), { FieldValue: {} }),
  auth: () => ({ verifyIdToken: async () => ({ uid: 'u1', email: 'me@example.com', email_verified: true }) }) };
const stubs = {
  '@google-cloud/functions-framework': { http(name, fn) { handler = fn; } },
  'firebase-admin': fakeAdmin,
  'web-push': { setVapidDetails() {}, sendNotification: async () => {}, generateVAPIDKeys: () => ({ publicKey: 'p', privateKey: 'q' }) } };
const origLoad = Module._load;
Module._load = function (req) { if (stubs[req]) return stubs[req]; return origLoad.apply(this, arguments); };

let calls = [];
global.fetch = async (url, opts) => {
  const body = JSON.parse(opts.body), p = url.replace(/^https?:\/\/[^/]+/, ''); calls.push(p + ' ' + body.access_token);
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  const bad = (code, msg) => ({ ok: false, status: 400, json: async () => ({ error_code: code, error_message: msg }) });
  const acct = (id, cur, av) => ({ account_id: id, name: 'Checking', mask: '1', type: 'depository', subtype: 'checking', balances: { current: cur, available: av, limit: null } });
  if (p === '/accounts/balance/get') {
    if (body.access_token === 'tokLive') return ok({ accounts: [acct('a1', 1200.5, 1100.25)] });
    if (body.access_token === 'tokNoLive') return bad('INVALID_FIELD', 'min_last_updated_datetime required');
    return bad('ITEM_LOGIN_REQUIRED', 'sign in again');
  }
  if (p === '/accounts/get') {
    if (body.access_token === 'tokLive') return ok({ accounts: [acct('a1', 900, 900)] });   // the stale stored copy
    if (body.access_token === 'tokNoLive') return ok({ accounts: [acct('a2', 50, 50)] });
    return bad('ITEM_LOGIN_REQUIRED', 'sign in again');
  }
  return bad('NOPE', p);
};
require('../server/index.js');
const call = async body => {
  const out = { code: 200, body: null };
  const req = { method: 'POST', query: {}, body, ip: '9.9.9.9', get: h => ({ origin: 'https://me.github.io', authorization: 'Bearer abc' })[h.toLowerCase()] };
  const res = { set() {}, status(c) { out.code = c; return this; }, json(v) { out.body = v; return this; }, send(v) { out.body = v; return this; } };
  await handler(req, res); return out;
};
(async () => {
  let r = await call({ action: 'balances' });
  eq('balances: ok', r.code, 200);
  const [chase, paypal, broken] = r.body.items;
  eq('a bank that supports it comes back live with both numbers (not the stale stored 900)', [chase.live, chase.accounts[0].current, chase.accounts[0].available], [true, 1200.5, 1100.25]);
  eq('a bank that cannot do live falls back to the stored balance and says so', [paypal.live, paypal.accounts[0].current, !!paypal.liveError], [false, 50, true]);
  eq('a broken connection reports its error', [broken.live, broken.accounts.length, broken.error.code], [false, 0, 'ITEM_LOGIN_REQUIRED']);
  eq('one live Plaid call per bank', calls.filter(c => c.startsWith('/accounts/balance/get')).length, 3);

  calls = []; r = await call({ action: 'items' });
  eq('items stays the stored balance and makes no live calls', [calls.filter(c => c.startsWith('/accounts/balance/get')).length, r.body.items[0].accounts[0].current], [0, 900]);

  let last; for (let i = 0; i < 12; i++) last = await call({ action: 'balances' });
  eq('live checks are limited to a few per minute', last.code, 429);

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
