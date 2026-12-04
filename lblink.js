/* ---------- LifeBud link (v46) ----------
   A small numbers-only summary other apps can read: paycheck buckets, goals, Review count, subscriptions,
   spending limits, bills and your live account balances (from Accounts). It does include names:
   subscription, bill and category names, and bank names with the last digits of each account. */
const LB = {timer: null, last: "", day: "", balAt: 0, diag: "", movesDirty: false};
function lbNextDue(last, freq){
  const t = todayIso(); let d = toD(last);
  const step = () => {
    if (freq === "Monthly") d.setMonth(d.getMonth() + 1);
    else if (freq === "Every 2 weeks") d.setDate(d.getDate() + 14);
    else if (freq === "Weekly") d.setDate(d.getDate() + 7);
    else if (freq === "Every 3 months") d.setMonth(d.getMonth() + 3);
    else d.setFullYear(d.getFullYear() + 1);
  };
  for (let i = 0; i < 400; i++){ step(); if (iso(d) >= t) break; }
  return iso(d);
}
function lbAccounts(){
  const b = (typeof plan === "function" && plan().balances) || {};
  const nm = x => typeof x === "string" ? x : ((x && x.name) || "");
  return Object.values(b).filter(a => a && typeof a.cur === "number").map(a => ({inst: nm(a.inst), name: a.name || "", mask: a.mask || "", type: a.type || "", subtype: a.subtype || "", current: a.cur,
    available: typeof a.avail === "number" ? a.avail : null, limit: typeof a.limit === "number" ? a.limit : null,
    // v54: the number Payday itself counts for this account, and which kind it is ("available" for bank accounts, "owed" for cards and loans).
    balance: typeof acctValue === "function" ? acctValue(a) : a.cur, basis: typeof acctBasis === "function" ? acctBasis(a) : "current"}));
}
// When the bank balances in this summary were checked, and whether they came live from the bank.
function lbBalMeta(){
  const b = Object.values((typeof plan === "function" && plan().balances) || {}).filter(a => a && typeof a.cur === "number");
  const ts = Math.max(0, ...b.map(a => a.ts || 0));
  return {at: ts || null, live: b.some(a => a.live)};
}
// Savings moves confirmed with "I moved" (newest last, last 50). Each id is the move's own transaction id and is never reused or
// changed. If the move is later undone (its charge deleted, or no longer counted as savings) the entry stays with undone: true.
function lbMoves(){
  const log = Array.isArray(S.settings.savingsMoves) ? S.settings.savingsMoves : [], live = {};
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "savings") live[t.id] = true; }));
  return log.slice(-50).map(m => {
    if (!m.undone && S.ready && !live[m.id]){ m.undone = true; LB.movesDirty = true; }   // remembered for good, so it can't flip back
    const e = {id: m.id, amount: m.amount, at: m.at}; if (m.undone) e.undone = true; return e;
  });
}
function lbSummary(){
  const list = periodList(); if (!list.length) return null;
  const p = list[list.length - 1], c = calc(p), end = periodEnd(p), today = todayIso();
  const led = savingsLedger(p), gs = goalProgress();
  const ms = S.settings.goalMilestones || {}, cutoff = addDays(today, -7), recent = [];
  gs.forEach(g => [25, 50, 75, 100].forEach(m => { const d = (ms[g.id] || {})[m]; if (d && d >= cutoff) recent.push({name: g.name, pct: m, date: d}); }));
  const subs = findSubscriptions().map(s => ({name: s.name, price: s.price, freq: s.freq, next: lbNextDue(s.last, s.freq), yearly: s.perYear}));
  const upcoming = subs.filter(s => s.next <= addDays(today, 30)).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 12);
  const changes = []; subs.forEach(s => { const pc = priceChange(s.name); if (pc && pc.date >= addDays(today, -60)) changes.push({name: s.name, from: pc.from, to: pc.to, date: pc.date}); });
  const daily = {}, from = addDays(today, -35);
  list.forEach(per => (S.periods[per].txns || []).forEach(t => { if ((t.fund === "personal" || t.fund === "gas" || t.fund === "debt") && +t.amount > 0 && t.date >= from && t.date <= today) daily[t.date] = r2((daily[t.date] || 0) + (+t.amount)); }));
  const cats = {}; (S.periods[p].txns || []).forEach(t => { if (t.fund === "personal" && +t.amount > 0){ const k = category(t); cats[k] = r2((cats[k] || 0) + (+t.amount)); } });
  const topCats = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, amount]) => ({name, amount}));
  const pend = pending();
  let budgets = [], bills = [];
  try{ budgets = limitRows(p).map(b => { const left = r2(b.limit - b.spent), r = b.limit ? b.spent / b.limit : 0; return {name: b.name, limit: b.limit, spent: b.spent, left, level: r > 1 ? "over" : r >= 0.8 ? "warn" : "ok"}; }); }catch(e){}
  try{ bills = plan().bills.map(b => ({b, next: nextBillDue(b)})).filter(x => x.next).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 15)
    .map(({b, next}) => ({name: b.name, amount: +b.amount || 0, next, status: next < today ? "overdue" : "due", lastPaid: ((b.paid || []).slice().sort().pop()) || null})); }catch(e){}
  return {
    v: 1, app: "payday", version: APP_VERSION, url: location.origin + location.pathname,
    period: {start: p, end, nextPayday: addDays(end, 1), pay: c.pay, extra: c.extra},
    personal: {budget: c.personalBudget, spent: c.personalSpent, left: c.personalLeft, carry: c.carry, owedIn: c.owedIn, rolledIn: c.rolledIn},
    gas: {budget: c.gasBudget, spent: c.gasSpent, left: c.gasLeft},
    debt: {budget: c.debtBudget, spent: c.debtSpent, left: r2(c.debtBudget - c.debtSpent)},
    savings: {owed: c.savings, moved: c.savingsMoved, toMove: led ? led.left : r2(c.savings - c.savingsMoved), pool: savingsPool()},
    review: {pending: pend.length, oldest: pend.length ? pend.map(i => i.date).filter(Boolean).sort()[0] || null : null},
    goals: gs.map(g => ({name: g.name, target: g.target, saved: g.saved, eta: g.eta ? iso(g.eta).slice(0, 7) : null})),
    milestones: recent,
    subs: {upcoming, changes, count: subs.length, yearly: r2(subs.reduce((a, s) => a + s.yearly, 0))},
    budgets, bills, topCats, daily, dailyFrom: from > list[0] ? from : list[0],
    accounts: lbAccounts(), balances: lbBalMeta(),
    savingsMoves: lbMoves()
  };
}
// force = always write (a new "at" even if nothing changed). opts.skipBalances = the caller just refreshed the balances itself.
async function lbPublish(force, opts){
  opts = opts || {};
  if (typeof DEMO !== "undefined" && DEMO) return;
  if (!store.cloud || !FB.db || !S.ready){ LB.diag = "Not sent: sign in to sync first (Settings > Sync)."; return; }
  let note = "";
  if (!plaidUrl()) note = "No Payday server link is saved, so there are no live balances (Accounts tab > Your server link).";
  else if (!opts.skipBalances && FB.user && typeof plaidCall === "function" && (force || Date.now() - LB.balAt > 30 * 60 * 1000)){
    LB.balAt = Date.now();
    try{
      const j = await plaidCall("items");
      if (j && Array.isArray(j.items)){
        PL.items = j.items; cacheBalances();
        const accts = j.items.flatMap(it => it.accounts || []), withBal = accts.filter(a => typeof a.current === "number").length, bad = j.items.find(it => it.error);
        if (!j.items.length) note = "Your server reports no connected banks. Connect one on the Accounts tab.";
        else if (!accts.length && bad) note = "Your bank connection has a problem: " + ((bad.error && bad.error.message) || "sign in to it again on the Accounts tab") + ".";
        else if (accts.length && !withBal) note = accts.some(a => "current" in a)
          ? "Your server is up to date, but Plaid returned no balances for your " + accts.length + " accounts. Plaid sometimes holds balances back until a bank refresh completes; try again in a few minutes. If it keeps happening, tell me which bank."
          : "Your Payday server is an older version: it returned " + accts.length + " accounts but doesn't send balances. Redeploy it from the server folder of this zip (steps in SETUP-PLAID.txt), then try again.";
      }
    }catch(e){ note = "Couldn't reach your Payday server: " + (e.message || "error") + "."; }
  }
  let s; try{ s = lbSummary(); }catch(e){ LB.diag = "Couldn't build the summary: " + e.message; return; }
  if (!s){ LB.diag = "Not sent: no paycheck periods yet."; return; }
  if (LB.movesDirty){ LB.movesDirty = false; store.save("settings", S.settings); }
  const json = JSON.stringify(s), day = todayIso();
  LB.diag = note || (s.accounts.length ? "Sent with " + s.accounts.length + " account balance" + (s.accounts.length === 1 ? "" : "s") + "." : "Sent, but no account balances yet. Open the Accounts tab, let your banks load, then try again.");
  if (!force && json === LB.last && LB.day === day) return;
  try{
    await FB.db.collection("users").doc(store.cloud.uid).collection("summary").doc("lifebud").set({json, at: Date.now(), v: 1});
    LB.last = json; LB.day = day;
  }catch(e){ LB.diag = "Couldn't save the summary (" + (e.code || "error") + ")."; }
}
function lbSchedule(){ if (!store.cloud) return; clearTimeout(LB.timer); LB.pending = true; LB.timer = setTimeout(() => { LB.pending = false; lbPublish(false); }, 4000); }
// v50: if Payday is closed or hidden before the 4-second wait ends, send the summary right away.
function lbFlush(){ if (!LB.pending) return; clearTimeout(LB.timer); LB.pending = false; LB.balAt = Date.now(); lbPublish(false); }
addEventListener("pagehide", lbFlush);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") lbFlush(); });
// v49: the code holds a one-time key for a separate LifeBud sign-in that can ONLY read
// users/<you>/summary/lifebud (see the Firestore rule in README.txt). It never holds your Google login.
// The key works once, within an hour; after that LifeBud stays signed in as that read-only user.
async function lbCode(){
  const cfg = fbConfig(), u = FB.auth && FB.auth.currentUser;
  if (!cfg || !u) return {err: "Sign in with Google first."};
  if (!plaidUrl()) return {err: "The LifeBud code comes from your Payday server. Add your server link on the Accounts tab first."};
  try{ const j = await plaidCall("lifebud_key"); return {code: "LBPD2." + btoa(JSON.stringify({k: cfg.apiKey, p: cfg.projectId, u: u.uid, t: j.token}))}; }
  catch(e){ return {err: /Unknown request/.test(e.message) ? "Your Payday server needs the v49 update to make LifeBud codes (SETUP-PLAID.txt, LifeBud section)." : /iam|signBlob|permission/i.test(e.message) ? "Your server isn’t allowed to make sign-in keys yet. Give it the “Service Account Token Creator” role (SETUP-PLAID.txt, LifeBud section)." : "Couldn’t get a LifeBud code: " + e.message}; }
}
function lbGoFromUrl(){
  const m = /^#go=(\w+)/.exec(location.hash); if (!m) return;
  const map = {home: "home", review: "review", accounts: "accounts", subs: "plan", trends: "trends", settings: "settings", bills: "plan", budgets: "plan", plan: "plan"}, view = map[m[1]];
  history.replaceState(null, "", location.pathname);
  if (!view) return;
  let tries = 0; const t = setInterval(() => { if (S.ready || ++tries > 40){ clearInterval(t); if (S.ready) go(view); } }, 250);
}
