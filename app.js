"use strict";
/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
// Hide amounts (Settings → Privacy and lock) swaps every formatted dollar amount for dots. Exports use raw numbers, so they're unaffected.
let PRIVATE = false;
const money = (n, opts={}) => {
  if (PRIVATE) return "$•••";
  const v = r2(n), a = Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
  if (opts.sign && v > 0) return "+$" + a;
  return (v < 0 ? "−$" : "$") + a;
};
const money0 = n => PRIVATE ? "$•••" : (n < 0 ? "−$" : "$") + Math.round(Math.abs(n)).toLocaleString("en-US");
const pad = n => String(n).padStart(2,"0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth()+1) + "-" + pad(d.getDate());
const toD = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = toD(s); d.setDate(d.getDate()+n); return iso(d); };
const todayIso = () => iso(new Date());
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const short = s => { const d = toD(s); return MON[d.getMonth()] + " " + d.getDate(); };
const longDay = s => { const d = toD(s); return d.toLocaleDateString("en-US",{weekday:"long", month:"short", day:"numeric"}); };
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
const clone = o => JSON.parse(JSON.stringify(o));
function hash(s){ let h = 0x811c9dc5; for (let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h>>>0).toString(36); }

const FUNDS = {
  personal:{label:"Personal", color:"var(--personal)"},
  gas:{label:"Gas", color:"var(--gas)"},
  debt:{label:"Debt", color:"var(--debt)"},
  income:{label:"Extra income", color:"var(--income)"},
  savings:{label:"Moved to savings", color:"var(--savings)"},
  paycheck:{label:"Paycheck", color:"var(--savings)"},
  skip:{label:"Skip", color:"var(--line)"}
};
const SOURCES = {
  paypal_mc:"PayPal Mastercard", paypal:"PayPal activity", chase_bank:"Chase checking",
  chase_amazon:"Chase Amazon card", other:"Other", manual:"Added by hand", sheet:"Spreadsheet"
};
/* ---------- version ---------- */
// Bump APP_VERSION (and the cache name in sw.js to match) with every update, and add a line to CHANGES.
const APP_VERSION = 56, APP_DATE = "2026-12-04";
const CHANGES = [
  [56, "2026-12-04", "LifeBud’s summary now lists the savings moves you confirmed with “I moved” (newest last, last 50). Each has its own id, and if you undo one it stays listed as undone, so LifeBud can keep a hand-entered savings account in step."],
  [55, "2026-11-30", "A paycheck that lands a day or two early or late no longer breaks the schedule: it starts the day the money arrives and your every-other-week payday carries on. A deposit within 6 days of a paycheck you already have is matched to it instead of starting a second one, and a new banner offers to combine two paychecks that are really one."],
  [54, "2026-11-28", "Bank accounts now count their Available balance (includes pending deposits) in Net worth, with a switch for the posted balance. The Accounts tab no longer says “stored” right after a live check, and explains Current vs Available. LifeBud’s summary says which balance Payday counts."],
  [53, "2026-11-28", "Refresh list now checks your banks for live balances, shows each account’s balance and how fresh it is, and rewrites LifeBud’s summary every time balances refresh. Live balances need the v53 server update."],
  [52, "2026-11-26", "Send a pending charge to Review early (the posted copy is recognized later), and the close-out checklist now lists charges still pending at the bank."],
  [51, "2026-11-13", "Paste from PayPal: copy a PayPal activity page (or your card’s page or statement) and paste it on the Import tab or in Match a statement. The statement check also shows what it saw when it finds nothing."],
  [50, "2026-11-10", "LifeBud stays current even when Payday is closed: your Payday server rebuilds the summary on every scheduled run (every 3 hours), using Payday's own code, with fresh bank balances. Payday also sends the summary right away when you close or leave it. Needs the server update (SETUP-PLAID.txt, LifeBud auto-refresh)."],
  [49, "2026-11-10", "Safer LifeBud link: the LifeBud code no longer contains your Google login. It now holds a one-time key for a read-only LifeBud sign-in that can only read the summary. Needs the server update and one Firestore rule (SETUP-PLAID.txt, LifeBud section). Make a new code and paste it in LifeBud."],
  [48, "2026-11-09", "LifeBud summary check now tells an old Payday server (no balances sent) apart from a bank that has no balances yet."],
  [47, "2026-11-09", "Update summary now (Settings > Sync > LifeBud) tells you exactly what was sent, or why no account balances were included."],
  [46, "2026-11-09", "LifeBud link is back: Payday saves a numbers-only summary (paycheck buckets, goals, Review count, subscriptions, spending limits, bills) plus your live account balances, so LifeBud's Net worth uses your real accounts. Settings > Sync > LifeBud."],
  [45, "2026-11-09", "End-of-paycheck forecast, Upcoming paychecks, emergency fund months, Can I afford it? with a 48-hour wait list, suggested limits, bills found from repeating charges, undo for Plan deletes, copy a summary, recent searches, paste a bank text, debt balances that follow your payments, savings in net worth, trip and event budgets, no-spend challenge, tap a limit to see its charges, this-week total, Not worth it."],
  [44, "2026-11-09", "Sort a charge straight from the alert, auto-confirm your usual charges (Review → Confirmed for you), monthly check-in with one-tap fixes, and a tidier Plan page with folding sections and jump buttons."],
  [43, "2026-11-09", "Automatic bank pulls with phone alerts (server step), pay stubs, card statement timing, tax helper, Your year recap, charged-twice and unusual-charge warnings, rule counts, category icons, demo mode, export to Google Sheets, fingerprint unlock, automatic round-ups, split a charge into an IOU. The app is now split into a few files."],
  [42, "2026-11-09", "New Plan page: bills with due dates, yearly costs, spending limits, debt payoff planner, net worth, IOUs, refunds/trials/returns, gas log, What if, savings growth. Safe to spend per day with a pace bar, payday countdown, no-spend streaks and biggest change on the Paycheck screen. Smart search (\u201cdining last month\u201d), averages per charge, calendar file, hide amounts, PIN lock, low-checking and bank sign-in warnings, app icon badge, buzz on swipe."],
  [41, "2026-11-06", "Pending charges now show first in What the pull found."],
  [40, "2026-11-05", "Swipe in Review, why-this-guess, rename all like this, New badges, More charts (paycheck history, extra income sources, savings over time, days of the week, new places, biggest, by account, charge size), goal milestones, restore one paycheck, export search results, storage meter, home-screen shortcuts, customize the Paycheck screen and bottom bar, Help."],
  [39, "2026-11-05", "Combined: filter a paycheck’s list, one-offs left out of averages, notes on a place, link from the Amazon orders list, spending calendar, backup check, download all receipts."],
  [38, "2026-11-03", "Match a statement can read a CSV or PDF and check it line by line, explains empty date ranges, All accounts option, Close out button on the Paycheck screen."],
  [37, "2026-11-01", "Tidier Settings with search, Jump anywhere (Ctrl+K), canceled subscription watch, price change flags, receipt photos, paycheck insights, text size."],
  [36, "2026-11-01", "Merge merchant names, category over time, subscription list, starred charges, one-page paycheck report, sync status, what changed on your other device."],
  [35, "2026-11-01", "Tags, compare two paychecks, closed paychecks protected, sort and filter Review, import history with undo, month view."],
  [34, "2026-11-01", "Close out a paycheck, match a statement (with monthly reminders), health check, faster manual adds, saved searches."],
  [33, "2026-11-01", "Test update: installed by sharing the zip straight to Payday."],
  [32, "2026-11-01", "Bulk edit confirmed charges, your own categories, search filters, Year in review, share the update zip straight to Payday."],
  [31, "2026-10-31", "Repeats grouped in Review, merchant view, change history with undo, check merges, paycheck notes, compact Review on PC."],
  [30, "2026-10-31", "Version number shown at the bottom of every page. Tap it to see what changed."],
  [29, "2026-10-31", "Your rules page, Undo after confirm or deny, Denied this paycheck, keyboard shortcuts in Review, spreadsheet-style .xlsx export."],
  [28, "2026-10-31", "Savings goals."],
  [27, "2026-10-31", "Tap a fund or the Personal box to see its charges."],
  [26, "2026-10-31", "Leftover Personal money: half rolls into the next paycheck, half goes to savings."],
  [25, "2026-10-31", "PayPal reloads from Chase left out on both ends."],
  [23, "2026-10-31", "Pop-ups only close with ✕."],
  [21, "2026-10-31", "Bulk select in Review."],
  [20, "2026-10-31", "Paste Amazon orders from the Your Orders page."]
];
const verLabel = () => `Payday v${APP_VERSION}`;
const DEFAULTS = {personalPct:0.439848378655353, savingsPct:0.459357998970976, debtPct:0.05, gasBudget:60, extraSavingsPct:0.548, extraGasPct:0.004, selfName:"Yianni Pantaratos", leftoverFrom:"2026-10-16", leftoverSavePct:0.5};

const CATS = [
  ["Gas", /\b(shell|exxon|mobil|sunoco|speedway|citgo|valero|sheetz|getty|lukoil|circle k|fuel)\b/i],
  ["Groceries", /wegmans|aldi|stop ?(&|and)? ?shop|shoprite|giant|kroger|lidl|trader joe|whole foods|costco|grocer|price chopper|hannaford|food lion|safeway|publix|walmart/i],
  ["Dining", /wendy|mcdonald|burger|taco|chipotle|pizza|domino|dunkin|starbucks|uber ?eats|doordash|grubhub|subway|chick|panera|restaurant|cafe|diner|bagel|wing|kfc|popeye|arby|five guys|7-?11|711|deli|food/i],
  ["Health", /cvs|walgreens|rite aid|pharm|inhal|doctor|dental|medical|hospital|vitamin|ashwag|theanine|urgent care|contact lens|vicks/i],
  ["Car", /geico|progressive|insurance|license plate|dmv|car wash|oil change|auto|tire|parking|toll|e-?z ?pass|jiffy|\blyft\b|\buber\b(?! ?eats)/i],
  ["Overdraft", /overdraft|\bnsf\b/i],
  ["Bills", /\bfee\b|verizon|t-mobile|at&t|spectrum|electric|utility|\brent\b|internet|interest charge/i],
  ["Subscriptions", /netflix|spotify|hulu|disney|apple\.com|icloud|youtube|patreon|xbox|playstation|subscription|chatgpt|anthropic|claude\.ai/i],
  ["Fun", /draftkings|fanduel|\bbet\b|casino|steam|ticket|movie|amc|brewery|concert|bowling/i],
  ["People", /zelle|venmo|cash ?app|gift|b ?day|birthday/i],
  ["Shopping", /amazon|amzn|temu|target|shein|ebay|best buy|etsy|aliexpress|tj ?maxx|marshalls|old navy|nike|home depot|lowe|socko/i],
  ["Vapes & smoke", /vape|smoke|dispo|tobacco/i]
];
function catName(k){ return (S.settings.catRename || {})[k] || k; }
function allCategories(){
  const custom = (S.settings.cats || []).map(c => c.name);
  return [...custom, ...CATS.map(c => c[0]).filter(n => n !== "Gas"), "Other"].filter((v, i, a) => v && a.indexOf(v) === i);
}
function category(t){ return catName(rawCategory(t)); }
function rawCategory(t){
  if (t.cat) return t.cat;
  if (t.fund === "gas") return "Gas";
  if (t.fund === "income") return "Extra income";
  if (t.fund === "savings") return "Moved to savings";
  if (t.fund === "debt") return "Debt";
  const text = ((t.desc || "") + " " + (t.orig || "") + " " + (t.details || "")).toLowerCase();
  for (const c of (S.settings.cats || [])) if ((c.words || []).some(w => w && text.includes(w))) return c.name;
  for (const [name, re] of CATS) if (re.test(t.desc)) return name;
  return "Other";
}
function norm(desc){
  return String(desc||"").toLowerCase()
    .replace(/^(paypal \*|pp\*|sq \*|tst\* ?|sp \*|py \*|amzn mktp us\*?)/,"")
    .replace(/[#*][\w-]+/g," ").replace(/\d+/g," ").replace(/[^a-z& ]/g," ")
    .replace(/\s+/g," ").trim().split(" ").slice(0,3).join(" ");
}
const TRANSFER_RE = /payment thank you|autopay|auto pay|automatic payment|epay|online payment|card payment|payment to chase|chase credit crd|synchrony|syncb|credit card payment|online transfer|transfer (to|from) (sav|chk|check)|mobile payment - thank|payment received/i;
const PAYCHECK_RE = /payroll|direct dep|dir dep|salary|paycheck|\bppd\b.*pay/i;
const GAS_RE = /\b(shell oil|shell service|exxon|exxonmobil|mobil|sunoco|speedway|citgo|valero|sheetz|getty|lukoil|circle k|fuel|bolla|gulf oil|hess|bp|cumberland farms|quickchek|kwik fill|marathon petro|conoco|phillips 66|chevron|texaco|arco|costco gas|sams fuel|gas station)\b/i;
// Places that only ever take money. If one shows up as money coming in (PayPal's debit card does this), it's really a charge.
const STORE_OUT_RE = /c-store|convenience|7-eleven|wawa|stewart'?s shops|quick ?chek/i;
function fixDirection(it, rawDesc){
  const k = norm(rawDesc), rule = (S.rules.dir || {})[k];
  if (rule){ if ((rule === "out") !== (it.flow < 0)){ it.flow = -it.flow; return true; } return false; }
  if (it.flow > 0 && (GAS_RE.test(rawDesc) || STORE_OUT_RE.test(rawDesc)) && !/refund|return|credit|reversal|cash ?back/i.test(rawDesc)){ it.flow = -it.flow; return true; }
  return false;
}
function applyShare(it, rawDesc){
  const sp = (S.rules.split || {})[norm(rawDesc)];
  if (!sp || sp === 1) return;
  it.flow = r2(it.flow * sp);
  if (!it.details) it.details = `Your share (${Math.round(sp*100)}%) of ${money(Math.abs(it.bank))}`;
}

/* ---------- state ---------- */
const S = {
  ready:false, mode:"loading", uid:null,
  settings:{...DEFAULTS}, periods:{}, inbox:{items:[], seen:[]}, rules:{map:{}},
  view:"home", pIdx:null, sel:null, imports:[], importSource:"auto", range:"6", deferRender:false
};
let sampleFn = null, downloadsNs = null, sampleImages = false;

/* ---------- storage (db, with a local fallback) ---------- */
const LKEY = "payday-local-v1";
function readLocal(){ try{ return JSON.parse(localStorage.getItem(LKEY) || "{}"); }catch(e){ return {}; } }
function writeLocal(all){ try{ localStorage.setItem(LKEY, JSON.stringify(all)); }catch(e){ toast("Couldn’t save on this device. The phone may be out of space."); } }
const cleanDoc = body => JSON.parse(JSON.stringify(body));
const store = {
  cloud:null,
  save(id, body){
    if (DEMO) return Promise.resolve(); // demo mode never saves
    body._u = Date.now();
    const all = readLocal(); all[id] = cleanDoc(body); writeLocal(all);
    if (typeof lbSchedule === "function") lbSchedule();
    if (this.cloud) return this.cloud.ref.doc(id).set(cleanDoc(body)).catch(e => toast("Couldn’t sync a change (" + (e.code || "error") + "). It’s still saved on this device."));
    return Promise.resolve();
  },
  remove(id){
    if (DEMO) return Promise.resolve();
    const all = readLocal(); delete all[id]; writeLocal(all);
    if (typeof lbSchedule === "function") lbSchedule();
    if (this.cloud) return this.cloud.ref.doc(id).delete().catch(() => toast("Couldn’t sync that delete. Try again."));
    return Promise.resolve();
  }
};
function applyDocs(docs){
  const periods = {};
  S.settings = {...DEFAULTS, ...(docs.settings || {})};
  S.inbox = docs.inbox ? {items:[], seen:[], ...clone(docs.inbox)} : {items:[], seen:[]};
  S.rules = docs.rules ? {map:{}, ...clone(docs.rules)} : {map:{}};
  S.amazon = docs.amazon ? {ships:[], ...clone(docs.amazon)} : {ships:[]};
  S.hist = docs.history ? {entries:[], ...clone(docs.history)} : {entries:[]};
  S.recon = docs.recon ? {matches:[], ...clone(docs.recon)} : {matches:[]};
  S.plan = docs.plan ? {...clone(PLAN_DEF), ...clone(docs.plan)} : clone(PLAN_DEF);
  S.autopull = docs.autopull ? clone(docs.autopull) : null;
  for (const [id, body] of Object.entries(docs)) if (id.startsWith("p-") && body && body.date) periods[body.date] = clone(body);
  S.periods = periods;
}
function localBoot(){
  S.mode = "local";
  let docs = {};
  try{ docs = JSON.parse(localStorage.getItem(LKEY) || "{}"); }catch(e){}
  applyDocs(docs); S.ready = true; render();
}
function isTyping(){ const a = document.activeElement; return a && $("#main").contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }
document.addEventListener("focusout", () => setTimeout(() => { if (S.deferRender && !isTyping()){ S.deferRender = false; render(); } }, 50));

/* ---------- money model ---------- */
function periodList(){ return Object.keys(S.periods).sort(); }
function periodFor(date){
  const list = periodList(); if (!list.length) return null;
  let found = list[0];
  for (const p of list) if (p <= date) found = p;
  return found;
}
function periodEnd(p){
  const list = periodList(), i = list.indexOf(p);
  return i >= 0 && i < list.length-1 ? addDays(list[i+1], -1) : addDays(cycleDate(p), 13);
}
// Paychecks come every other week, but one can land a day or two off (a holiday, bank timing). A paycheck starts the day the
// money arrives; `usual` remembers the usual payday so the every-other-week schedule carries on from there.
function cycleDate(p){ return (S.periods[p] && S.periods[p].usual) || p; }
const dayGap = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
// An existing paycheck that starts within 6 days of this date. Real paychecks are 14 days apart, so this is the same paycheck.
function nearPaycheck(date){ return periodList().find(q => q !== date && Math.abs(dayGap(q, date)) <= 6) || null; }
// If this new paycheck is a few days early or late, the usual payday it stands in for.
function usualFor(date){
  const l = periodList(); if (!l.length) return null;
  const last = l[l.length - 1]; if (date <= last) return null;
  const exp = addDays(cycleDate(last), 14), d = dayGap(date, exp);
  return d !== 0 && Math.abs(d) <= 4 ? exp : null;
}
// Two paychecks that start within 6 days of each other: nearly always one paycheck entered twice.
function dupPaychecks(){ const l = periodList(); for (let i = 1; i < l.length; i++) if (dayGap(l[i-1], l[i]) <= 6) return [l[i-1], l[i]]; return null; }
// Combine two paychecks that are really one. The result starts the day the money arrived (the earlier date) and keeps the later
// date as the usual payday. amountFrom: "early" or "late" decides which entered amount is kept.
function combinePaychecks(early, late, amountFrom){
  const a = S.periods[early], b = S.periods[late]; if (!a || !b) return null;
  const snap = snapUndo();
  a.txns = [...(a.txns || []), ...(b.txns || [])];
  a.amount = r2(amountFrom === "late" ? b.amount : a.amount);
  if (!a.usual) a.usual = late;
  if (!a.note && b.note) a.note = b.note;
  if (a.carryIn === undefined && b.carryIn !== undefined) a.carryIn = b.carryIn;
  if (b.closed && !a.closed) a.closed = b.closed;
  delete S.periods[late];
  S.pIdx = null; render();
  const hid = logHist({kind: "note", text: `Combined the ${short(early)} and ${short(late)} paychecks into one`});
  savePeriod(early); store.remove("p-" + late);
  toastUndo(`Combined into one paycheck starting ${short(early)}.`, snap, hid);
  return early;
}
// Overspending on Personal carries into the next paycheck (what the spreadsheet called "overdraft").
// A period can pin its own carryIn; otherwise it is worked out from the paycheck before it.
// What last paycheck hands to this one.
// Overspending: the whole amount carries in (you start behind).
// Leftover (from the leftoverFrom paycheck on): part rolls into Personal money, the rest is added to savings to move.
function fromPrev(p){
  const list = periodList(), i = list.indexOf(p);
  if (i <= 0) return {carry: 0, save: 0, leftover: 0};
  const prev = list[i-1], left = calc(prev).personalLeft, st = S.settings;
  if (left < 0) return {carry: r2(-left), save: 0, leftover: 0};
  if (left > 0 && st.leftoverFrom && prev >= st.leftoverFrom){
    const save = r2(left * (+st.leftoverSavePct || 0));
    return {carry: -r2(left - save), save, leftover: r2(left)};
  }
  return {carry: 0, save: 0, leftover: 0};
}
function autoCarry(p){ return fromPrev(p).carry; }
function calc(p){
  const per = S.periods[p], st = S.settings, tx = per.txns || [];
  const sum = f => r2(tx.filter(t => t.fund === f).reduce((a,t) => a + (+t.amount||0), 0));
  const pay = +per.amount || 0, extra = sum("income"), eg = +st.extraGasPct || 0;
  const personalBudget = r2(pay*st.personalPct + extra*(1 - st.extraSavingsPct - eg));
  const manual = typeof per.carryIn === "number";
  const fp = (!manual || (st.leftoverFrom && p > st.leftoverFrom)) ? fromPrev(p) : {carry: 0, save: 0, leftover: 0};
  const carry = r2(manual ? per.carryIn : fp.carry);
  const leftoverSave = manual ? 0 : fp.save;
  const gasBudget = r2(+st.gasBudget + extra*eg);
  const personalSpent = sum("personal"), gasSpent = sum("gas"), debtSpent = sum("debt");
  const ru = roundupFor(p); // round-ups (Plan → Savings growth) move from Personal to savings
  return {
    pay, extra, carry, autoCarry: !manual, owedIn: carry > 0 ? carry : 0, rolledIn: carry < 0 ? -carry : 0, leftoverSave, prevLeftover: manual ? 0 : fp.leftover, personalBudget, personalSpent, roundups: ru, personalLeft: r2(personalBudget - carry - personalSpent - ru),
    gasBudget, gasSpent, gasLeft: r2(gasBudget - gasSpent),
    debtBudget: r2(pay*st.debtPct), debtSpent,
    savings: r2(pay*st.savingsPct + extra*st.extraSavingsPct + leftoverSave + ru),
    savingsBase: r2(pay*st.savingsPct), savingsExtra: r2(extra*st.extraSavingsPct), savingsMoved: sum("savings")
  };
}
// Review only deals with the current (latest) paycheck. A new paycheck deposit can still come through so the next one can be started.
function curRange(){ const l = periodList(); if (!l.length) return null; const p = l[l.length-1]; return [p, periodEnd(p)]; }
function inCur(it){ const r = curRange(); return !r || (it.date >= r[0] && it.date <= r[1]) || ((it.isPay || it.fund === "paycheck") && it.date >= r[0]); }
function pending(){ return S.inbox.items.filter(i => i.status === "pending"); }

/* ---------- savings: what you owe vs. what you actually moved ---------- */
function pinSavingsStart(){
  const per = periodList();
  if (!S.settings.savingsStart && per.length && S.ready){ S.settings.savingsStart = per[per.length-1]; setTimeout(() => store.save("settings", S.settings), 0); }
}
function savingsStart(){
  pinSavingsStart();
  const per = periodList(); if (!per.length) return null;
  return S.settings.savingsStart && per.includes(S.settings.savingsStart) ? S.settings.savingsStart : (S.settings.savingsStart && S.settings.savingsStart <= per[per.length-1] ? per.find(p => p >= S.settings.savingsStart) : per[per.length-1]);
}
function savingsLedger(upTo){
  const start = savingsStart(); if (!start || upTo < start) return null;
  let before = 0, owed = 0, moved = 0;
  for (const p of periodList()){
    if (p < start || p > upTo) continue;
    const c = calc(p);
    if (p === upTo){ owed = c.savings; moved = c.savingsMoved; }
    else before += c.savings - c.savingsMoved;
  }
  before = r2(before);
  return {before, owed: r2(owed), moved: r2(moved), left: r2(before + owed - moved)};
}
/* ---------- rendering ---------- */
const ICONS = {
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg>',
  review:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13l2.5-8h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h4.5l1 2h5l1-2H20"/></svg>',
  import:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>',
  accounts:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3 20h18"/></svg>',
  trends:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/></svg>',
  settings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  left:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  month:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  year:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/></svg>',
  starred:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  charts:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18l5-6 4 3 7-9"/><path d="M4 21h16"/></svg>',
  right:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>'
};
ICONS.plan = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="17" rx="2.5"/><path d="M8 2.5v3M16 2.5v3M8 11l2 2 4-4M8 17h8"/></svg>';
const TAB_POOL = {home:"Paycheck", review:"Review", import:"Import", accounts:"Accounts", trends:"Trends", plan:"Plan", search:"Search", month:"Month", year:"Year", starred:"Starred", charts:"Charts", settings:"Settings"};
const DEFAULT_TABS = ["review","import","accounts","trends"];
function tabList(){ const mid = ((S.settings && S.settings.tabs) || DEFAULT_TABS).filter(k => TAB_POOL[k] && k !== "home" && k !== "settings").slice(0, 4); return [["home", TAB_POOL.home], ...mid.map(k => [k, TAB_POOL[k]]), ["settings", TAB_POOL.settings]]; }
const TABS = [["home","Paycheck"],["review","Review"],["import","Import"],["accounts","Accounts"],["trends","Trends"],["settings","Settings"]];
function renderTabs(){
  const n = pending().length;
  if (n && typeof autoConfirmSoon === "function") autoConfirmSoon();
  // Number on the app icon (Android/desktop installs that support it).
  try{ if (navigator.setAppBadge){ if (n) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {}); } }catch(_){}
  $("#tabs").innerHTML = '<div class="brand">Payday</div>' + tabList().map(([k,l]) =>
    `<button data-tab="${k}" ${S.view===k?'aria-current="page"':""}><span class="ico">${ICONS[k]}</span>${l}${k==="review"&&n?`<span class="badge num">${n>99?"99+":n}</span>`:""}</button>`).join("") + `<button class="navver" data-act="whatsnew">${verLabel()}</button>`;
}
function render(){
  renderTabs();
  $("#fab").hidden = !(S.ready && S.view === "home" && periodList().length);
  if (!S.ready) return;
  const m = $("#main");
  if (S.view === "home") m.innerHTML = viewHome();
  else if (S.view === "review"){ m.innerHTML = viewReview(); applyRFocus(false); bindSwipe(); }
  else if (S.view === "import") m.innerHTML = viewImport();
  else if (S.view === "accounts") m.innerHTML = viewAccounts();
  else if (S.view === "trends") m.innerHTML = viewTrends();
  else if (S.view === "search") m.innerHTML = viewSearch();
  else if (S.view === "rules") m.innerHTML = viewRules();
  else if (S.view === "history") m.innerHTML = viewHistory();
  else if (S.view === "year") m.innerHTML = viewYear();
  else if (S.view === "health") m.innerHTML = viewHealth();
  else if (S.view === "tags") m.innerHTML = viewTags();
  else if (S.view === "imports") m.innerHTML = viewImports();
  else if (S.view === "compare") m.innerHTML = viewCompare();
  else if (S.view === "month") m.innerHTML = viewMonth();
  else if (S.view === "charts") m.innerHTML = viewCharts();
  else if (S.view === "help") m.innerHTML = viewHelp();
  else if (S.view === "merge") m.innerHTML = viewMerge();
  else if (S.view === "cattime") m.innerHTML = viewCatTime();
  else if (S.view === "subs") m.innerHTML = viewSubs();
  else if (S.view === "starred") m.innerHTML = viewStarred();
  else if (S.view === "cats") m.innerHTML = viewCats();
  else if (S.view === "merges") m.innerHTML = viewMerges();
  else if (S.view === "plan"){ m.innerHTML = viewPlan(); setTimeout(foldPlan, 0); }
  else if (S.view === "debt") m.innerHTML = viewDebt();
  else if (S.view === "networth") m.innerHTML = viewNetWorth();
  else if (S.view === "gas") m.innerHTML = viewGas();
  else if (S.view === "whatif") m.innerHTML = viewWhatIf();
  else if (S.view === "tax") m.innerHTML = viewTax();
  else if (S.view === "recap") m.innerHTML = viewRecap();
  else if (S.view === "checkin") m.innerHTML = viewCheckin();
  else if (S.view === "paydays") m.innerHTML = viewPaydays();
  else { m.innerHTML = viewSettings(); enhanceSettings(); }
  if (DEMO) m.insertAdjacentHTML("afterbegin", `<div class="banner" style="background:var(--personal);color:var(--on-personal);border:0"><span>🧪</span><span style="flex:1"><b>Demo mode</b><span class="small" style="display:block">Made-up data. Nothing is saved.</span></span><button class="btn sm" data-act="demo-end">Exit demo</button></div>`);
  m.insertAdjacentHTML("beforeend", `<button class="ver" data-act="whatsnew" aria-label="${verLabel()}, see what’s new">${verLabel()} • ${short(APP_DATE)}</button><div class="ver" style="margin-top:0;cursor:default" data-sync>${syncDot()} ${syncLabel()}</div>`);
}
function go(view){ S.sel = null; S.rsel = null; S.view = view; render(); window.scrollTo(0,0); if (view === "accounts") plaidAutoLoad(); }


/* ---------- Amazon orders: import your order history and link it to charges ---------- */
function amzShips(){ return (S.amazon && S.amazon.ships) || []; }
function amzOrders(){
  const m = {};
  for (const sh of amzShips()){ const o = m[sh.order] = m[sh.order] || {key: "o|" + sh.order, order: sh.order, date: sh.date, ship: sh.ship, total: 0, items: [], n: 0}; o.total = r2(o.total + sh.total); o.items.push(...sh.items); o.n++; if (sh.ship > o.ship) o.ship = sh.ship; }
  return Object.values(m).filter(o => o.n > 1);
}
function amzFind(key){ return key.startsWith("o|") ? amzOrders().find(o => o.key === key) || null : amzShips().find(x => x.key === key) || null; }
function amzLabel(sh){ const it = sh.items.filter(Boolean); return it.length ? it.slice(0, 2).map(n => n.length > 60 ? n.slice(0, 57) + "…" : n).join(", ") + (it.length > 2 ? ` (+${it.length - 2} more)` : "") : "Amazon order " + sh.order; }
function amzCharges(){
  const out = [];
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund !== "income" && +t.amount > 0 && AMAZON_RE.test((t.desc || "") + " " + (t.orig || ""))) out.push({kind:"tx", p, ref:t, amt: Math.abs(t.bank !== undefined ? t.bank : t.amount), date:t.date}); }));
  S.inbox.items.forEach(i => { if (i.status === "pending" && i.flow < 0 && AMAZON_RE.test(i.desc + " " + (i.orig || ""))) out.push({kind:"rv", p:null, ref:i, amt: Math.abs(i.bank !== undefined ? i.bank : i.flow), date:i.date}); });
  return out;
}
function amzLinkedKeys(){ return new Set(amzCharges().map(c => c.ref.amz).filter(Boolean)); }
const dayDiff = (a, b) => (toD(a) - toD(b)) / 864e5;
function amzCandidates(c, wide){
  const used = amzLinkedKeys();
  const pool = [...amzShips(), ...amzOrders()].filter(sh => !used.has(sh.key) || sh.key === c.ref.amz);
  return pool.map(sh => ({sh, diff: Math.abs(sh.total - c.amt), days: dayDiff(c.date, sh.ship || sh.date)}))
    .filter(x => wide ? Math.abs(x.days) <= 21 : (x.diff < 0.015 && x.days >= -3 && x.days <= 7))
    .sort((a,b) => a.diff - b.diff || Math.abs(a.days) - Math.abs(b.days));
}
function amzLink(c, key){
  const sh = amzFind(key); if (!sh) return;
  c.ref.amz = key;
  if (!c.ref.details) c.ref.details = amzLabel(sh);
  return c.kind === "tx" ? savePeriod(c.p) : saveInbox();
}
function amzAutoLink(){
  // Link only when the match is unambiguous both ways: one order fits the charge, and that order fits only this charge.
  const charges = amzCharges().filter(c => !c.ref.amz), claims = {};
  const picks = [];
  for (const c of charges){ const cand = amzCandidates(c, false); if (cand.length === 1){ picks.push([c, cand[0].sh.key]); claims[cand[0].sh.key] = (claims[cand[0].sh.key] || 0) + 1; } }
  let n = 0; const touched = new Set(); let inbox = false;
  for (const [c, key] of picks) if (claims[key] === 1){ c.ref.amz = key; if (!c.ref.details) c.ref.details = amzLabel(amzFind(key)); if (c.kind === "tx") touched.add(c.p); else inbox = true; n++; }
  touched.forEach(p => savePeriod(p)); if (inbox) saveInbox();
  return n;
}
function amzParse(rows){
  const hi = rows.findIndex((r, i) => i < 20 && r.some(c => /order id/i.test(c)) && r.some(c => /product name|title|^items?$/i.test(c.trim())));
  if (hi < 0) return null;
  const H = rows[hi].map(h => h.trim().toLowerCase()), col = re => H.findIndex(h => re.test(h));
  const cId = col(/^order id$|order id/), cDate = (() => { const a = col(/^order date/); return a >= 0 ? a : col(/^date$/); })(), cShip = col(/ship date/), cName = col(/product name|^title$|^items?$/),
        cTotal = col(/^total owed$/), cAmt = cTotal >= 0 ? cTotal : col(/item total|total amount|shipment item subtotal$|^total$/), cUnit = col(/^unit price$/), cTax = col(/^unit price tax$/), cQty = col(/^quantity$/), cStatus = col(/order status/);
  if (cId < 0 || cDate < 0) return null;
  const ships = {};
  for (const r of rows.slice(hi + 1)){
    const id = (r[cId] || "").trim(); if (!id) continue;
    if (cStatus >= 0 && /cancel/i.test(r[cStatus] || "")) continue;
    const date = parseDate(r[cDate]); if (!date) continue;
    const ship = cShip >= 0 ? (parseDate(r[cShip]) || date) : date;
    let amt = cAmt >= 0 ? parseAmt(r[cAmt]) : NaN;
    if (isNaN(amt) && cUnit >= 0) amt = ((parseAmt(r[cUnit]) || 0) + (cTax >= 0 ? (parseAmt(r[cTax]) || 0) : 0)) * (cQty >= 0 ? (parseFloat(r[cQty]) || 1) : 1);
    if (isNaN(amt)) continue;
    const key = id + "|" + ship;
    const sh = ships[key] = ships[key] || {key, order: id, date, ship, total: 0, items: []};
    sh.total = r2(sh.total + Math.abs(amt));
    const name = cName >= 0 ? (r[cName] || "").trim() : ""; if (name && !sh.items.includes(name)) sh.items.push(name);
  }
  return Object.values(ships).filter(sh => sh.total > 0);
}
async function amzMerge(ships){
  const fromFile = ships.filter(sh => !sh.pasted), fileOrders = new Set(fromFile.map(sh => sh.order));
  const byKey = {};
  for (const sh of amzShips()) if (!(sh.pasted && fileOrders.has(sh.order))) byKey[sh.key] = sh;
  for (const sh of ships){
    if (sh.pasted && Object.values(byKey).some(x => !x.pasted && x.order === sh.order)) continue; // already have the detailed version
    const old = byKey[sh.key]; byKey[sh.key] = old && old.items.length > sh.items.length && sh.pasted ? {...sh, items: old.items} : sh;
  }
  S.amazon = {kind:"amazon", ships: Object.values(byKey).sort((a,b) => b.ship.localeCompare(a.ship)), at: Date.now()};
  await store.save("amazon", S.amazon);
  // Charges linked to a pasted order keep their link when the detailed file replaces it.
  const touched = new Set(); let inbox = false;
  for (const c of amzCharges()){
    if (!c.ref.amz || amzFind(c.ref.amz)) continue;
    const order = c.ref.amz.replace(/^o\|/, "").split("|")[0], parts = amzShips().filter(sh => sh.order === order);
    if (!parts.length) continue;
    const exact = parts.find(sh => Math.abs(sh.total - c.amt) < 0.015);
    c.ref.amz = exact ? exact.key : parts.length > 1 ? "o|" + order : parts[0].key;
    if (c.kind === "tx") touched.add(c.p); else inbox = true;
  }
  touched.forEach(p => savePeriod(p)); if (inbox) saveInbox();
  return amzAutoLink();
}
// Reads the text you get by selecting everything on Amazon's Your Orders page and copying it.
function amzParseText(text){
  const lines = text.replace(/\r/g, "").split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const STOP = /^(ask alexa|view return|view refund|return\/refund status|your item has been|rate (and review|your)|add to cart|see item details|item details|order again|hide order|unhide order|manage|share|visit the|1-click|get it by|delivery by|buy it again|view your item|view item|track package|return or replace items?|return items?|replace items?|write a (product )?review|leave seller feedback|view order details|order details|view invoice|invoice|archive order|get product support|get help with order|ask product question|share gift receipt|problem with order|cancel items?|view related transactions|see all|show more|sold by|return window|eligible for return|returned|refund|your package|package (was|is)|delivered|arriving|now arriving|expected|shipped|not yet shipped|it'?s on the way|out for delivery|auto-?delivered|subscribe|subscription|quantity|qty|condition|gift|ship to|order placed|total|order #|recipient|buy again|your orders|orders|search all orders|digital orders|cancelled orders|local store orders|amazon pay|not yet dispatched|dispatched|paid|price|deliver|leave a review|product support|you purchased|purchased|this item|change|apply|filter|past \d+|\d{4}$)/i;
  const out = []; let cur = null, afterShipTo = false;
  const finish = () => { if (cur && cur.order && cur.date && cur.total > 0){ out.push({key: cur.order + "|" + cur.date, order: cur.order, date: cur.date, ship: cur.date, total: cur.total, items: cur.items, pasted: true}); } };
  for (let i = 0; i < lines.length; i++){
    const l = lines[i];
    let m;
    if ((m = l.match(/^order placed:?\s*(.*)$/i))){ finish(); cur = {items: []}; const d = m[1] || lines[i+1] || ""; cur.date = parseDate(d.replace(/^on /i, "")); if (!m[1]) i++; continue; }
    if (!cur) continue;
    if ((m = l.match(/^total:?\s*(.*)$/i)) && cur.total === undefined){ const v = m[1] || lines[i+1] || ""; const a = parseAmt(v); if (!isNaN(a)){ cur.total = Math.abs(a); if (!m[1]) i++; } continue; }
    if ((m = l.match(/order\s*#\s*:?\s*([0-9D][0-9A-Z]{2}-\d{7}-\d{7})/i))){ cur.order = m[1]; continue; }
    if (/^ship to:?$/i.test(l)){ afterShipTo = true; continue; }
    if (afterShipTo){ afterShipTo = false; if (l.length < 40) continue; }
    if (!cur.order) continue;
    if (STOP.test(l) || /^\$?[\d,.]+$/.test(l) || /^(sold|supplied|shipped|fulfilled) by/i.test(l) || l.length < 12 || !/[a-z]{3}/i.test(l)) continue;
    if (/^(january|february|march|april|may|june|july|august|september|october|november|december|mon|tue|wed|thu|fri|sat|sun)/i.test(l) && l.length < 30) continue;
    if (!cur.items.includes(l) && cur.items.length < 12) cur.items.push(l);
  }
  finish();
  return out;
}
// One-time cleanup of labels picked up from Amazon page buttons before they were filtered out.
const AMZ_JUNK = /^(ask alexa[^,]*|view return[^,]*|view refund[^,]*|rate your[^,]*|add to cart|see item details)$/i;
function amzScrub(){
  if (S._amzScrubbed || !S.ready) return; S._amzScrubbed = true;
  let shipsChanged = false;
  for (const sh of amzShips()){ const before = sh.items.length; sh.items = sh.items.filter(n => !AMZ_JUNK.test(n.trim())); if (sh.items.length !== before) shipsChanged = true; }
  const touched = new Set(); let inbox = false;
  for (const c of amzCharges()){
    const d = c.ref.details; if (!d) continue;
    const parts = d.split(/,\s*(?=[A-Z])/), kept = parts.filter(p => !AMZ_JUNK.test(p.trim()));
    if (kept.length !== parts.length){ const sh = c.ref.amz && amzFind(c.ref.amz); c.ref.details = sh ? amzLabel(sh) : kept.join(", "); if (!c.ref.details) delete c.ref.details; if (c.kind === "tx") touched.add(c.p); else inbox = true; }
  }
  if (shipsChanged) store.save("amazon", S.amazon);
  touched.forEach(p => savePeriod(p)); if (inbox) saveInbox();
  if (shipsChanged || touched.size || inbox) setTimeout(() => { render(); toast("Removed “Ask Alexa about this order” from your Amazon labels."); }, 0);
}
function amzPasteSheet(){
  openSheet(`<h2>Paste your Amazon orders</h2>
    <ol class="small muted" style="margin:0 0 12px;padding-left:18px;line-height:1.6">
      <li>Open <a href="https://www.amazon.com/gp/css/order-history" target="_blank" rel="noopener" style="color:var(--ink)">Your Orders on Amazon</a>. A computer is easiest.</li>
      <li>Select everything on the page (<b>Ctrl+A</b>, or on a phone long-press any text and tap <b>Select all</b>), then copy.</li>
      <li>Paste it below and tap Import. For older orders, go to the next page on Amazon and paste again. Pasting the same orders twice is fine.</li>
    </ol>
    <textarea class="input" id="amzPaste" placeholder="Paste the Your Orders page here" style="min-height:160px;font-family:var(--body)"></textarea>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="amz-paste-ok">Import</button></div>`);
}
async function amzImport(file){
  try{
    let texts = [];
    if (/\.zip$/i.test(file.name)){
      if (!window.JSZip) throw new Error("The zip reader didn’t load. Unzip the file and pick the CSV inside instead.");
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const csvs = Object.values(zip.files).filter(f => !f.dir && /\.csv$/i.test(f.name));
      for (const f of csvs) texts.push(await f.async("string"));
    } else texts.push(await file.text());
    let ships = [];
    for (const t of texts){ const got = amzParse(parseCSV(t)); if (got) ships = ships.concat(got); }
    if (!ships.length) throw new Error("No orders found. Pick the Amazon order history file (Retail.OrderHistory or Your Orders).");
    const n = await amzMerge(ships);
    render(); toast(`${ships.length} Amazon shipment${ships.length===1?"":"s"} imported. ${n} charge${n===1?"":"s"} linked automatically.`);
  }catch(e){ toast(e.message || "Couldn’t read that file."); }
}
function amzPickSheet(kind, p, id){
  const c = amzCharges().find(x => x.kind === kind && x.ref.id === id); if (!c) return;
  const cand = amzCandidates(c, true).slice(0, 20);
  openSheet(`<h2>Which Amazon order?</h2>
    <p class="muted" style="margin:-6px 0 12px">Charge of ${money(c.amt)} on ${esc(short(c.date))}. Closest amounts first, from 3 weeks either side.</p>
    ${cand.length ? `<div class="list">${cand.map(x => `<div class="tx" style="cursor:default;align-items:flex-start"><span class="mid"><span class="d" style="display:block;white-space:normal">${esc(amzLabel(x.sh))}</span><span class="c">${x.sh.key.startsWith("o|") ? "Whole order" : "Shipped"} ${esc(short(x.sh.ship))} • #${esc(x.sh.order)}${x.diff < 0.015 ? " • exact amount" : ""}</span></span>
      <span style="text-align:right"><span class="a num" style="display:block">${money(x.sh.total)}</span><button class="btn sm" style="margin-top:6px" data-act="amz-link" data-k="${esc(kind)}|${esc(p || "")}|${esc(id)}" data-key="${esc(x.sh.key)}">Link</button></span></div>`).join("")}</div>` : `<p class="muted">No Amazon orders within 3 weeks of this charge. Import a newer order history.</p>`}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="close">Close</button></div>`);
}
function amzPanel(){
  const ships = amzShips(), linked = amzLinkedKeys();
  const newest = ships.length ? ships.reduce((a, s) => s.ship > a ? s.ship : a, "") : null;
  return `<div class="panel" style="margin:0 0 12px">
    <h3 style="margin-bottom:4px">Your Amazon orders</h3>
    <p class="small muted" style="margin:0 0 10px">${ships.length ? `${ships.length} shipments imported, newest from ${esc(short(newest))}. ${[...linked].length} linked to charges.` : "Import your order history to see what every Amazon charge was."}</p>
    <div class="row"><button class="btn sm" data-act="amz-paste">Paste from Your Orders</button><label class="btn ghost sm" style="display:inline-flex;align-items:center;cursor:pointer">Import a file<input type="file" id="amzIn" accept=".zip,.csv,application/zip,text/csv" style="position:absolute;width:1px;height:1px;opacity:0"></label>${ships.length ? `<button class="btn ghost sm" data-act="amz-auto">Match again</button>` : ""}</div>
    <p class="small muted" style="margin:10px 0 0"><b style="color:var(--ink)">Paste</b> is instant: copy your Your Orders page on Amazon and paste it in. <b style="color:var(--ink)">Import a file</b> is optional and gives exact per-package amounts.</p>
    <details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:700">Getting the file (optional, slower)</summary>
      <p class="small muted" style="margin:8px 0 0">1. On amazon.com (easiest on a computer), open Account, then <b>Request Your Data</b> (under Data and Privacy).<br>2. Choose <b>Your Orders</b> and submit, then confirm the email Amazon sends.<br>3. Amazon emails a download link, usually within a few days. Download the zip and pick it here, no need to unzip.<br>Do it again every month or two to bring in newer orders. Anything already imported is just updated, never doubled.</p></details>
  </div>`;
}
function amzOrdersList(){
  const ships = amzShips(); if (!ships.length) return `<div class="list"><div class="empty"><h3>No Amazon orders yet</h3>Import your order history above.</div></div>`;
  const byKey = {}; amzCharges().forEach(c => { if (c.ref.amz) byKey[c.ref.amz] = c; });
  const q = (S.q || "").trim().toLowerCase();
  const rows = ships.filter(sh => !q || sh.items.join(" ").toLowerCase().includes(q) || sh.order.includes(q) || sh.total.toFixed(2).includes(q)).slice(0, 300);
  return `<p class="small muted" style="margin:0 0 8px">${rows.length} shipment${rows.length===1?"":"s"}, newest first.</p><div class="list">${rows.map(sh => { const c = byKey[sh.key] || (() => { const o = Object.keys(byKey).find(k => k === "o|" + sh.order); return o ? byKey[o] : null; })();
    return `<div class="tx" style="cursor:default;align-items:flex-start"><span class="mid"><span class="d" style="display:block;white-space:normal">${esc(amzLabel(sh))}</span><span class="c">Shipped ${esc(short(sh.ship))} • #${esc(sh.order)}<br>${c ? `Linked to the ${money(c.amt)} charge on ${esc(short(c.date))}` : "No charge linked yet"}</span>${c ? "" : `<button class="btn ghost sm" style="margin-top:6px;min-height:30px;padding:3px 10px" data-act="amz-pickcharge" data-key="${esc(sh.key)}">Link a charge</button>`}</span><span class="a num">${money(sh.total)}</span></div>`; }).join("")}</div>`;
}

/* ---------- search (with Amazon labeling) ---------- */
const AMAZON_RE = /amazon|amzn|kindle|audible|prime video|amazon prime/i;
function searchRows(){
  const q = (S.q || "").trim().toLowerCase(), mode = S.qMode || "amazon";
  const rows = [];
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => rows.push({kind:"tx", p, id:t.id, date:t.date, desc:t.desc, orig:t.orig || "", details:t.details || "", amount: t.fund === "income" ? +t.amount : -(+t.amount), fund:t.fund, src:t.src, amz:t.amz, cat: category(t), tags: t.tags || []})));
  S.inbox.items.filter(i => i.status === "pending").forEach(i => rows.push({kind:"rv", p: periodFor(i.date), id:i.id, date:i.date, desc:i.desc, orig:i.orig || "", details:i.details || "", amount:i.flow, fund:i.fund, src:i.src, amz:i.amz, cat: category(i), tags: i.tags || []}));
  const F = S.qf || {}, Q = parseQuery(q);
  return rows.filter(r => {
    const text = (r.desc + " " + r.orig + " " + r.details + " " + (r.tags || []).map(g => "#" + g).join(" ")).toLowerCase();
    if (F.tag && !(r.tags || []).includes(F.tag)) return false;
    if ((mode === "amazon" || mode === "amazon-unlabeled") && !AMAZON_RE.test(r.desc + " " + r.orig)) return false;
    // Spreadsheet entries like "amazon license plate bulbs" already say what the item was.
    if (mode === "amazon-unlabeled" && (r.details || (r.src === "sheet" && r.desc.replace(AMAZON_RE, "").replace(/[^a-z]/gi, "").length > 2))) return false;
    // Smart search: words must all match (name, label, tag, category or amount); phrases like "over $20" or "last month" become filters.
    if (q && !(text.includes(q) || String(Math.abs(r.amount).toFixed(2)).includes(q)) && !(wordsMatch(r, Q.words, text) && passQF(r, Q.F))) return false;
    if (F.from && r.date < F.from) return false;
    if (F.to && r.date > F.to) return false;
    if (F.fund && r.fund !== F.fund) return false;
    if (F.src && r.src !== F.src) return false;
    if (F.cat && r.cat !== catName(F.cat)) return false;
    if (F.min && Math.abs(r.amount) < +F.min) return false;
    if (F.max && Math.abs(r.amount) > +F.max) return false;
    if (F.where === "review" && r.kind !== "rv") return false;
    if (F.where === "confirmed" && r.kind !== "tx") return false;
    return true;
  }).sort((a,b) => b.date.localeCompare(a.date));
}
function amzRowExtra(r){
  if (!amzShips().length || r.amount >= 0 || !AMAZON_RE.test(r.desc + " " + r.orig)) return "";
  const k = `${esc(r.kind)}|${esc(r.p || "")}|${esc(r.id)}`;
  if (r.amz){ const sh = amzFind(r.amz); return `<div class="small" style="margin:0 0 8px;padding:8px 10px;border-radius:10px;background:var(--sunk)">🔗 ${sh ? `${esc(amzLabel(sh))} <span class="muted">• #${esc(sh.order)}, shipped ${esc(short(sh.ship))}</span>` : "Linked order not found"} <button class="btn ghost sm" style="margin-left:6px;min-height:30px;padding:3px 10px" data-act="amz-unlink" data-k="${k}">Unlink</button></div>`; }
  const c = amzCharges().find(x => x.kind === r.kind && x.ref.id === r.id); const best = c ? amzCandidates(c, false)[0] : null;
  return `<div class="small" style="margin:0 0 8px;padding:8px 10px;border-radius:10px;background:var(--sunk)">${best ? `Looks like: <b>${esc(amzLabel(best.sh))}</b> <span class="muted">(${money(best.sh.total)}, shipped ${esc(short(best.sh.ship))})</span><div class="row" style="margin-top:6px"><button class="btn sm" data-act="amz-link" data-k="${k}" data-key="${esc(best.sh.key)}">Link it</button><button class="btn ghost sm" data-act="amz-pick" data-k="${k}">Pick another order</button></div>` : `<span class="muted">No order with this exact amount.</span> <button class="btn ghost sm" style="margin-left:6px" data-act="amz-pick" data-k="${k}">Pick an order</button>`}</div>`;
}
function searchResults(){
  if (S.qMode === "amazon-orders") return amzOrdersList();
  const rows = searchRows(), shown = rows.slice(0, 300);
  const spent = rows.filter(r => r.amount < 0).reduce((a,r) => a - r.amount, 0);
  const Q = parseQuery((S.q || "").trim()), heard = Q.notes.length ? `<p class="small muted" style="margin:0 0 8px">Searching for: ${[Q.words.length ? "“" + esc(Q.words.join(" ")) + "”" : "", ...Q.notes.map(esc)].filter(Boolean).join(" • ")}</p>` : "";
  if (!rows.length) return `${heard}<div class="list"><div class="empty"><h3>${S.qMode === "amazon-unlabeled" ? "Every Amazon charge has a label" : "Nothing found"}</h3>${S.qMode === "amazon-unlabeled" ? "Nice work." : `Try another word or amount.${S.qMode !== "all" ? " This is only searching Amazon. Tap Everything to search all charges." : ""}`}</div></div>`;
  const outs = rows.filter(r => r.amount < 0), big = outs.reduce((m, r) => Math.max(m, -r.amount), 0);
  const avg = (S.q || "").trim() && outs.length >= 2 ? `<p class="small" style="margin:0 0 8px;padding:8px 10px;border-radius:10px;background:var(--sunk)">Average <b class="num">${money(spent / outs.length)}</b> per charge over ${outs.length} charges. Biggest <span class="num">${money(big)}</span>.${(() => { const ds = outs.map(r => r.date).sort(); const span = daysBetween(ds[0], ds[ds.length - 1]); return span >= 28 ? ` About <span class="num">${money(spent / (span / 30.4))}</span> a month.` : ""; })()}</p>` : "";
  return `${heard}${avg}<div class="row" style="justify-content:space-between;margin:0 0 8px"><p class="small muted" style="margin:0">${rows.length} charge${rows.length===1?"":"s"}, ${money(spent)} spent${rows.length > shown.length ? `. Showing the newest ${shown.length}` : ""}.</p><span class="row" style="gap:6px"><button class="btn ghost sm" data-act="sx-csv" style="min-height:30px;padding:3px 10px">Export CSV</button><button class="btn ghost sm" data-act="sx-xlsx" style="min-height:30px;padding:3px 10px">.xlsx</button></span></div>
  <div class="list">${shown.map(r => `<div style="padding:12px 14px;border-top:1px solid var(--line)">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start"><b style="min-width:0;overflow-wrap:anywhere">${esc(r.desc)}</b><span class="num" style="font-family:var(--display);font-weight:700;white-space:nowrap;${r.amount>0?"color:var(--pos)":""}">${r.amount > 0 ? "+" + money(r.amount) : money(-r.amount)}</span></div>
    <div class="small muted" style="margin:2px 0 8px">${esc(longDay(r.date))}${r.p ? ` • ${esc(short(r.p))} paycheck` : ""}${r.src && SOURCES[r.src] ? ` • ${esc(SOURCES[r.src])}` : ""}${r.kind === "rv" ? ` • <span class="chip">In Review</span>` : ""}</div>
    ${amzRowExtra(r)}
    <input class="input" data-label="${r.kind}|${esc(r.p || "")}|${esc(r.id)}" value="${esc(r.details)}" placeholder="What was it? e.g. phone case, birthday gift" aria-label="What was ${esc(r.desc)} on ${esc(short(r.date))}?" enterkeyhint="done">
  </div>`).join("")}</div>`;
}
function filterPanel(){
  const F = S.qf || {}, n = Object.values(F).filter(Boolean).length;
  const opt = (list, val) => list.map(([v,l]) => `<option value="${esc(v)}" ${v===(val||"")?"selected":""}>${esc(l)}</option>`).join("");
  return `<details class="panel" style="margin:0 0 10px;padding:10px 14px" ${S.qfOpen ? "open" : ""} data-act="qf-toggle"><summary style="cursor:pointer;font-weight:700">Filters${n ? ` (${n} on)` : ""}</summary>
    <div class="grid2" style="margin-top:10px">
      <label class="field"><span>From</span><input class="input" type="date" data-qf="from" value="${esc(F.from || "")}"></label>
      <label class="field"><span>To</span><input class="input" type="date" data-qf="to" value="${esc(F.to || "")}"></label>
      <label class="field"><span>Fund</span><select class="input" data-qf="fund">${opt([["","Any"],["personal","Personal"],["gas","Gas"],["debt","Debt"],["income","Extra income"],["savings","Moved to savings"],["skip","Skip"]], F.fund)}</select></label>
      <label class="field"><span>Account</span><select class="input" data-qf="src">${opt([["","Any"], ...Object.entries(SOURCES)], F.src)}</select></label>
      <label class="field"><span>Category</span><select class="input" data-qf="cat">${opt([["","Any"], ...allCategories().map(c => [c, catName(c)])], F.cat)}</select></label>
      <label class="field"><span>Tag</span><select class="input" data-qf="tag">${opt([["","Any"], ...allTags().map(g => [g, "#" + g])], F.tag)}</select></label>
      <label class="field"><span>Where</span><select class="input" data-qf="where">${opt([["","Anywhere"],["confirmed","Confirmed"],["review","In Review"]], F.where)}</select></label>
      <label class="field"><span>Amount at least</span><input class="input num" inputmode="decimal" data-qf="min" value="${esc(F.min || "")}" placeholder="$"></label>
      <label class="field"><span>Amount at most</span><input class="input num" inputmode="decimal" data-qf="max" value="${esc(F.max || "")}" placeholder="$"></label>
    </div>
    ${n ? `<button class="btn ghost sm" data-act="qf-clear">Clear filters</button>` : ""}
  </details>`;
}
function viewSearch(){
  amzScrub();
  const mode = S.qMode || "amazon";
  const chip = (k, l) => `<button data-act="q-mode" data-m="${k}" aria-pressed="${mode===k}">${l}</button>`;
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="home" aria-label="Back to Paycheck">${ICONS.left}</button>Search</h1></div>
  <input class="input" id="q" type="search" value="${esc(S.q || "")}" placeholder="Try “dining last month” or “amazon over $50”" autocomplete="off" style="margin-bottom:10px">
  ${recentChips()}
  ${savedSearchChips()}
  ${filterPanel()}
  <div class="seg" style="margin-bottom:12px">${chip("amazon","Amazon")}${chip("amazon-unlabeled","Amazon without a label")}${chip("amazon-orders","Amazon orders")}${chip("all","Everything")}</div>
  ${mode !== "all" ? amzPanel() : ""}
  ${mode !== "all" && mode !== "amazon-orders" ? `<p class="small muted" style="margin:0 0 12px">Type what you bought in the box under each charge. It saves when you leave the box. To look items up, open <a href="https://www.amazon.com/gp/css/order-history" target="_blank" rel="noopener" style="color:var(--ink)">Your Orders on Amazon</a> and match the date and amount. Amazon charges your card when each package ships, so one order can show up as more than one charge.</p>` : ""}
  <div id="qres">${searchResults()}</div>`;
}
function saveLabel(key, value){
  const [kind, p, id] = key.split("|"); const v = value.trim();
  if (kind === "tx"){ const per = S.periods[p]; const t = per && (per.txns || []).find(x => x.id === id); if (!t) return; if ((t.details || "") === v) return; if (v) t.details = v; else delete t.details; savePeriod(p); }
  else { const it = S.inbox.items.find(i => i.id === id); if (!it) return; if ((it.details || "") === v) return; if (v) it.details = v; else delete it.details; saveInbox(); }
  toast(v ? "Label saved." : "Label removed.");
}
// One-time fix: old spreadsheet "over draft" lines are carry-overs, not purchases.
// Moving them into the paycheck's carried-over amount keeps "Personal left" exactly the same.
function fixOverdraftLines(){
  if (!S.ready) return;
  let n = 0;
  for (const p of periodList()){
    const per = S.periods[p], od = (per.txns || []).filter(t => t.fund === "personal" && /^\s*over\s*-?\s*draft/i.test(t.desc || "") && t.src === "sheet");
    if (!od.length) continue;
    const add = r2(od.reduce((a, t) => a + (+t.amount || 0), 0));
    per.carryIn = r2((typeof per.carryIn === "number" ? per.carryIn : 0) + add);
    per.txns = per.txns.filter(t => !od.includes(t)); n += od.length;
    savePeriod(p);
  }
  if (n) setTimeout(() => toast(`Fixed ${n} old “over draft” line${n===1?"":"s"}: now counted as carried-over overspending, not a purchase.`), 400);
}
function viewHome(){
  fixOverdraftLines();
  const list = periodList();
  if (!list.length) return `
    <h1>Payday</h1>
    <div class="panel" style="margin-top:16px">
      <h2>Start with your next paycheck</h2>
      <p class="muted">Enter the amount from your paystub. It gets split into Personal, Savings, Gas and Debt the same way your spreadsheet does.</p>
      <div class="row"><button class="btn yellow" data-act="new-period">Add a paycheck</button>
      <label class="btn ghost" style="display:inline-flex;align-items:center;cursor:pointer">Restore from backup<input type="file" id="restoreIn" accept="*/*" style="position:absolute;width:1px;height:1px;opacity:0"></label></div>
      <p class="small muted" style="margin:12px 0 0">Have a Payday backup file? Restore it to bring back all your paychecks and history.</p>
    </div>${S.mode==="local"?localNotice():""}`;
  if (S.pIdx === null || S.pIdx >= list.length) S.pIdx = list.length - 1;
  const p = list[S.pIdx], per = S.periods[p], c = calc(p), end = periodEnd(p);
  const today = todayIso(), latest = S.pIdx === list.length - 1;
  const daysLeft = Math.max(0, Math.round((toD(end) - toD(today)) / 864e5) + 1);
  const avail = r2(c.personalBudget + c.rolledIn);
  const pct = avail > 0 ? Math.min(100, Math.max(0, (c.personalSpent + c.owedIn) / avail * 100)) : 0;
  const nPend = pending().length;
  const nextPay = addDays(cycleDate(list[list.length-1]), 14);
  const tot = Math.max(1, c.personalBudget + c.savings + c.gasBudget + c.debtBudget);
  const seg = (v, col, t) => `<span style="flex:${Math.max(v,0)/tot};background:${col}" title="${t}"></span>`;

  const banners = [];
  { const L = latest ? savingsLedger(p) : null;
    if (L && L.left > 0.004) banners.push(`<button class="banner" data-act="save-moved" style="border-color:var(--savings)"><span class="dot" style="background:var(--savings)"></span><span><b>Move ${money(L.left)} to savings</b><span class="small muted">${L.before > 0.004 ? `${money(L.before)} left over from before + ` : ""}${money(r2(L.owed - L.moved))} from this paycheck. Tap when it’s moved.</span></span><span class="go">I moved it</span></button>`); }
  { const dp = dupPaychecks(); if (dp){ const g = dayGap(dp[0], dp[1]); banners.unshift(`<button class="banner" data-act="dup-open" style="border-color:var(--debt)"><span class="dot" style="background:var(--debt)"></span><span><b>Two paychecks ${g} day${g===1?"":"s"} apart: ${esc(short(dp[0]))} and ${esc(short(dp[1]))}</b><span class="small muted">Probably one paycheck counted twice. Tap to combine them.</span></span><span class="go">Fix</span></button>`); } }
  { const due = closeoutDue()[0]; if (due) banners.push(`<button class="banner" data-act="co-open" data-p="${due}"><span class="dot" style="background:var(--ink)"></span><span><b>Close out the ${esc(short(due))} paycheck</b><span class="small muted">A quick checklist before you move on</span></span><span class="go">Close out</span></button>`); }
  { const R = reconReminder(); if (R && latest) banners.push(`<div class="banner" style="flex-wrap:wrap"><span class="dot" style="background:var(--income)"></span><span style="flex:1;min-width:200px"><b>Double-check ${esc(monthName(R.month))} statements</b><span class="small muted">${esc(R.due.map(d => SOURCES[d.src]).join(", "))}</span></span><span class="row" style="gap:6px"><button class="btn sm" data-act="recon-open" data-src="${esc(R.due[0].src)}" data-m="${esc(R.month)}">Match</button><button class="btn ghost sm" data-act="recon-snooze" data-m="${esc(R.month)}">Skip this month</button></span></div>`); }
  { const w = latest ? backupWarning() : null; if (w) banners.push(`<button class="banner" data-act="open-settings-sync"><span class="dot" style="background:var(--debt)"></span><span><b>Backups may have stopped</b><span class="small muted">${esc(w)}</span></span><span class="go">Check</span></button>`); }
  if (nPend) banners.push(`<button class="banner" data-tab="review"><span class="dot" style="background:var(--debt)"></span><span><b>${nPend} charge${nPend>1?"s":""} waiting for review</b><span class="small muted">From your imported statements</span></span><span class="go">Review</span></button>`);
  const lb = lastBackup();
  if (!(FB.user && driveOn()) && (!lb || Math.round((toD(today) - toD(lb)) / 864e5) >= 14)) banners.push(`<button class="banner" data-act="backup"><span class="dot" style="background:var(--gas)"></span><span><b>${lb ? "Time for a backup" : "Back up your data"}</b><span class="small muted">${lb ? "Last one was " + short(lb) : "Everything is saved only on this device"}</span></span><span class="go">Back up</span></button>`);
  if (latest && checkinDue()) banners.push(`<button class="banner" data-act="ci-open"><span class="dot" style="background:var(--savings)"></span><span><b>Your ${esc(monthName(lastMonthKey()))} check-in is ready</b><span class="small muted">A minute: how the month went and a few one-tap fixes</span></span><span class="go">Open</span></button>`);
  if (latest){ banners.push(...alertBanners(), ...planBanners()); setTimeout(plaidQuietLoad, 0); }
  if (latest && today >= addDays(nextPay, -1)) banners.push(`<button class="banner" data-act="new-period"><span class="dot" style="background:var(--savings)"></span><span><b>Payday on ${short(nextPay)}?</b><span class="small muted">Start the next paycheck</span></span><span class="go">Start</span></button>`);

  const allTx = (per.txns || []).slice().sort((a,b) => b.date.localeCompare(a.date) || 0);
  const PF = S.pf || {};
  const txns = allTx.filter(t => (!PF.fund || t.fund === PF.fund) && (!PF.star || t.star) && (!PF.rcpt || t.rcpt) && (!PF.cat || rawCategory(t) === PF.cat) && (!PF.tag || (t.tags || []).includes(PF.tag)));
  const byDay = {};
  txns.forEach(t => (byDay[t.date] = byDay[t.date] || []).push(t));
  const txHtml = txns.length ? Object.keys(byDay).sort().reverse().map(d => {
    const dayTotal = byDay[d].filter(t => t.fund!=="income" && t.fund!=="savings").reduce((a,t)=>a+(+t.amount||0),0);
    return `<div class="day"><div class="dh"><span>${esc(longDay(d))}</span><span class="num">${dayTotal?money(dayTotal):""}</span></div><div class="list">${byDay[d].map(txRow).join("")}</div></div>`;
  }).join("") : `<div class="list"><div class="empty"><h3>Nothing spent yet</h3>Tap + to add a charge, or import a statement.</div></div>`;

  return `
  <div class="topbar home">
    <h1 style="display:flex;align-items:center;gap:12px">Paycheck <button class="iconbtn" data-act="jump" aria-label="Jump anywhere" title="Jump anywhere (Ctrl+K)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h12M13 6l6 6-6 6"/></svg></button><button class="iconbtn" data-act="open-search" aria-label="Search charges" title="Search charges"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button><button class="iconbtn" data-act="privacy-toggle" aria-pressed="${privacyOn()}" aria-label="${privacyOn() ? "Show amounts" : "Hide amounts"}" title="${privacyOn() ? "Show amounts" : "Hide amounts"}">${privacyOn() ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 12s3.5-6 9-6c2 0 3.7.8 5 1.8M21 12s-3.5 6-9 6c-2 0-3.7-.8-5-1.8M4 20L20 4"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>'}</button></h1>
    <div class="period-nav">
      <button class="iconbtn" data-act="prev" ${S.pIdx===0?"disabled":""} aria-label="Previous paycheck">${ICONS.left}</button>
      <div class="period-label">${short(p)} – ${short(end)}<small>${per.closed ? `✅ Closed <button class="linkish small" data-act="co-open" data-p="${p}" style="font-weight:400;text-decoration:underline">view</button>` : latest ? (daysLeft ? daysLeft + " day" + (daysLeft>1?"s":"") + " left" : "Ended") : "Past paycheck"}</small></div>
      <button class="iconbtn" data-act="next" ${latest?"disabled":""} aria-label="Next paycheck">${ICONS.right}</button>
    </div>
  </div>
  ${latest && plaidUrl() ? `<button class="banner" data-act="home-pull" ${PL.busy ? "disabled" : ""}><span class="dot" style="background:var(--personal);border:1.5px solid var(--ink)"></span><span><b>${PL.busy ? `<span class="spinner"></span> ${esc(PL.busy)}` : "Pull new charges from my bank"}</b><span class="small muted">${PL.err ? esc(PL.err) : "Everything for this paycheck goes to Review"}</span></span><span class="go">${PL.busy ? "" : "Pull"}</span></button>${PL.last && !PL.busy ? `<div style="margin:-6px 0 12px;text-align:right"><button class="btn ghost sm" data-act="pull-results">See what the last pull found</button></div>` : ""}` : ""}
  ${(() => { const A = awaySummary(); return A ? `<div class="banner" style="background:var(--sunk);flex-wrap:wrap"><span>🔄</span><span style="flex:1;min-width:200px"><b>On your ${esc(A.where)}</b><span class="small muted">${esc(A.text)}.</span></span><button class="btn ghost sm" data-act="away-ok">Got it</button></div>` : ""; })()}
  ${homeStyle()}
  <div class="row hs-row" style="justify-content:space-between;margin:-4px 0 12px"><div class="seg"><button aria-pressed="true">Paycheck</button><button data-act="view-month" aria-pressed="false">Month</button></div>
    <span class="row" style="gap:6px"><button class="btn ghost sm" data-tab="plan">Plan</button>${starredList().length ? `<button class="btn ghost sm" data-act="open-starred">★ ${starredList().length} starred</button>` : ""}${per.closed ? "" : `<button class="btn ghost sm" data-act="co-open" data-p="${p}">Close out</button>`}<button class="btn ghost sm" data-act="report" data-p="${p}">Report</button></span></div>
  ${per.note ? `<button class="banner" data-act="edit-pay" style="background:var(--sunk)"><span>📝</span><span style="white-space:pre-wrap">${esc(per.note)}</span><span class="go small">Edit</span></button>` : ""}
  ${banners.join("")}
  <div class="home-grid">
    <div class="col-left">
      <section class="hero" aria-label="Personal spending money. Tap to see Personal charges" role="button" tabindex="0" data-act="fund-list" data-f="personal" style="cursor:pointer">
        <div class="lbl"><span>Personal money left</span><span class="num">${Math.round(pct)}% used</span></div>
        <div class="big num ${c.personalLeft<0?"over":""}">${money(c.personalLeft)}</div>
        <div class="meter"><i style="width:${pct}%"></i></div>
        <div class="foot"><span class="num">${money(c.personalSpent)} spent${c.owedIn ? ` + ${money(c.owedIn)} carried over` : ""}</span><span class="num">of ${money(avail)}</span></div>${c.rolledIn ? `<div class="small" style="margin-top:6px">Includes ${money(c.rolledIn)} left over from last paycheck${c.leftoverSave ? `. The other ${money(c.leftoverSave)} goes to savings` : ""}.</div>` : ""}
      </section>
      ${latest ? safeCard() : ""}
      <div class="split" aria-label="How this paycheck is split">
        <div class="bar">${seg(c.personalBudget,"var(--personal)","Personal")}${seg(c.savings,"var(--savings)","Savings")}${seg(c.gasBudget,"var(--gas)","Gas")}${seg(c.debtBudget,"var(--debt)","Debt")}</div>
        <div class="legend"><span>Paycheck <b class="num" style="color:var(--ink)">${money(c.pay)}</b>${c.extra?` + <b class="num" style="color:var(--ink)">${money(c.extra)}</b> extra`:""}</span><button class="btn ghost sm" data-act="edit-pay" style="min-height:30px;padding:3px 10px">Edit</button></div>
      </div>
      <div class="funds">
        ${(() => { const L = savingsLedger(p);
          if (!L) return fundRow("Savings", "var(--savings)", money(c.savings), c.extra ? `${money(c.savingsBase)} from pay + ${money(c.savingsExtra)} from extra` : `${Math.round(S.settings.savingsPct*1000)/10}% of your paycheck`, null);
          const due = r2(L.before + L.owed);
          const sub = `${money(L.moved)} moved of ${money(due)}` + (L.before > 0.004 ? ` (${money(L.before)} carried over)` : L.before < -0.004 ? ` (${money(-L.before)} ahead from before)` : "") + (c.extra ? `. Includes ${money(c.savingsExtra)} from extra income` : "") + (c.leftoverSave ? `. Includes ${money(c.leftoverSave)}, half of last paycheck’s leftover` : "");
          return fundRow("Savings", "var(--savings)", L.left > 0.004 ? money(L.left) + "<small>still to move</small>" : "Done<small>" + (L.left < -0.004 ? money(-L.left) + " ahead" : "all moved") + "</small>", sub, due > 0 ? L.moved / due : 1);
        })()}
        ${fundRow("Gas", "var(--gas)", money(c.gasLeft) + "<small>left</small>", `${money(c.gasSpent)} of ${money(c.gasBudget)}`, c.gasBudget ? c.gasSpent/c.gasBudget : 0)}
        ${fundRow("Debt", "var(--debt)", money(c.debtSpent) + "<small>paid</small>", `Up to ${money(c.debtBudget)} if needed`, c.debtBudget ? c.debtSpent/c.debtBudget : 0)}
        ${fundRow("Extra income", "var(--income)", money(c.extra), c.extra ? `${Math.round(S.settings.extraSavingsPct*100)}% goes to savings` : "Side jobs, sales, gifts", null)}
      </div>
      ${limitsCard(p)}
      ${goalsCard()}
    </div>
    <div class="col-right">
      ${allTx.length > 4 && !homeHidden("filters") ? payFilterBar(allTx) : ""}
      <div class="section-h"><h2>Transactions</h2>${S.sel?"":`<span class="small muted num">${txns.length} item${txns.length===1?"":"s"}${txns.length?` <button class="btn ghost sm" data-act="tx-select" style="margin-left:8px">Select</button>`:""}</span>`}</div>
      ${S.sel ? `<div class="selbar"><span class="grow small muted num">${S.sel.size} selected</span><button class="btn ghost sm" data-act="tx-select-all">${S.sel.size===txns.length?"Clear":"Select all"}</button><button class="btn ghost sm" data-act="tx-select-cancel">Cancel</button><button class="btn danger sm" data-act="tx-bulk-delete" ${S.sel.size?"":"disabled"}>Delete${S.sel.size?" "+S.sel.size:""}</button></div>
      <div class="row" style="gap:8px;margin:-4px 0 12px">
        <select class="input" data-act="tx-bulk-fund" style="width:auto;min-height:38px;padding:6px 10px" ${S.sel.size?"":"disabled"} aria-label="Change fund"><option value="">Change fund…</option>${[["personal","Personal"],["gas","Gas"],["debt","Debt"],["income","Extra income"],["savings","Moved to savings"]].map(([v,l]) => `<option value="${v}">${l}</option>`).join("")}</select>
        <select class="input" data-act="tx-bulk-cat" style="width:auto;min-height:38px;padding:6px 10px" ${S.sel.size?"":"disabled"} aria-label="Change category"><option value="">Change category…</option><option value="__auto">Automatic</option>${allCategories().map(c => `<option value="${esc(c)}">${esc(catName(c))}</option>`).join("")}</select>
        <button class="btn ghost sm" data-act="tx-bulk-tag" ${S.sel.size?"":"disabled"}>Add a tag</button>
        <select class="input" data-act="tx-bulk-move" style="width:auto;min-height:38px;padding:6px 10px" ${S.sel.size?"":"disabled"} aria-label="Move to paycheck"><option value="">Move to paycheck…</option>${periodList().slice().reverse().filter(q => q !== p).map(q => `<option value="${q}">${short(q)} to ${short(periodEnd(q))}</option>`).join("")}</select>
      </div>` : ""}
      ${txHtml}
    </div>
  </div>${S.mode==="local"?localNotice():""}`;
}
function localNotice(){ return ""; }
const FUND_KEYS = {"Savings":"savings","Gas":"gas","Debt":"debt","Extra income":"income"};
function fundRow(name, color, amt, sub, ratio){
  return `<div class="fund clickable" role="button" tabindex="0" data-act="fund-list" data-f="${FUND_KEYS[name] || ""}" aria-label="See ${name} charges"><span class="strip" style="background:${color}"></span><div><div class="name">${name}</div><div class="sub num">${sub}</div></div><div class="amt num">${amt}</div>${ratio===null?"":`<div class="mini"><i style="width:${Math.min(100,Math.max(0,ratio*100))}%;background:${ratio>1?"var(--neg)":color}"></i></div>`}</div>`;
}
function txRow(t){
  const cat = category(t), f = FUNDS[t.fund] || FUNDS.personal;
  const inc = t.fund === "income";
  const sel = S.sel, on = sel && sel.has(t.id);
  return `<button class="tx${on?" sel":""}" data-act="${sel?"tx-toggle":"edit-tx"}" data-id="${esc(t.id)}" ${sel?`role="checkbox" aria-checked="${!!on}"`:""}>${sel?`<span class="ck" aria-hidden="true">${on?"✓":""}</span>`:""}<span class="av" style="background:${f.color}${catEmoji(t) ? ";font-size:19px" : ""}">${catEmoji(t) ? esc(catEmoji(t)) : esc((t.desc||"?").trim().charAt(0).toUpperCase())}</span><span class="mid"><span class="d" style="display:block">${t.star ? "★ " : ""}${esc(t.desc||"Untitled")}${t.rcpt ? " 📎" : ""}</span><span class="c">${t.oneoff ? "One-off • " : ""}${(t.tags||[]).length ? (t.tags.map(g => "#" + esc(g)).join(" ") + " • ") : ""}${t.details?esc(t.details)+" • ":""}${esc(cat)}${t.fund!=="personal"&&!inc?" • "+f.label+" fund":""}${t.src&&t.src!=="sheet"&&t.src!=="manual"?" • "+esc(SOURCES[t.src]||t.src):""}</span></span><span class="a num ${inc||t.amount<0?"inc":""}">${inc?money(t.amount,{sign:true}):t.amount<0?"+"+money(-t.amount):money(t.amount)}</span></button>`;
}

/* ---------- review ---------- */
function fundSeg(it){
  const opts = it.flow > 0 ? ["income","paycheck","personal","skip"] : ["personal","gas","debt","savings","skip"];
  return `<div class="seg" role="group" aria-label="Where this goes">${opts.map(f => `<button data-act="pick" data-id="${esc(it.id)}" data-fund="${f}" aria-pressed="${it.fund===f}"><span class="sw" style="background:${FUNDS[f].color}"></span>${f==="personal"&&it.flow>0?"Refund":FUNDS[f].label}</button>`).join("")}</div>`;
}
function fixWaitingDirections(){
  let n = 0;
  const bills = S.inbox.items.filter(it => it.status === "pending" && isCardPayment(it));
  if (bills.length){ S.inbox.items = S.inbox.items.filter(it => !bills.includes(it)); setTimeout(() => { saveInbox(); toast(`Left out ${bills.length} card payment${bills.length===1?"":"s"} or PayPal reload${bills.length===1?"":"s"}. That money is counted when you actually spend it.`); }, 0); }
  let nSave = 0;
  for (const it of S.inbox.items) if (it.status === "pending" && it.flow < 0 && it.fund !== "savings" && !it.saveChecked){ it.saveChecked = true; if (isSavingsMove(it)){ it.fund = "savings"; nSave++; } }
  if (nSave) setTimeout(() => { saveInbox(); toast(`${nSave} payment${nSave===1?"":"s"} to yourself set to Moved to savings.`); }, 0);
  for (const it of S.inbox.items) if (it.status === "pending" && !it.dirChecked){
    it.dirChecked = true;
    if (it.bank === undefined) it.bank = it.flow;
    if (fixDirection(it, it.orig || it.desc)){ it.fund = suggest(it); n++; }
  }
  if (n){ setTimeout(() => { saveInbox(); toast(`${n} charge${n===1?" was":"s were"} showing as money in. Fixed.`); }, 0); }
}
function isCompact(){ try{ return localStorage.getItem("payday-compact") === "1" && matchMedia("(min-width:900px)").matches; }catch(e){ return false; } }
function fundOptsFor(flow){ return flow < 0 ? [["personal","Personal"],["gas","Gas"],["debt","Debt"],["savings","Moved to savings"],["skip","Skip"]] : [["income","Extra income"],["paycheck","Paycheck"],["personal","Refund"],["skip","Skip"]]; }
function compactRow(it, picked){
  const opts = fundOptsFor(it.flow).map(([v,l]) => `<option value="${v}" ${it.fund===v?"selected":""}>${l}</option>`).join("");
  return `<article class="rv cmp ${picked ? "picked" : ""}" data-rid="${esc(it.id)}"><div class="crow">
    ${S.rsel ? `<input type="checkbox" class="rck" data-rsel="${esc(it.id)}" ${picked ? "checked" : ""} aria-label="Select ${esc(it.desc)}">` : ""}
    <span class="cdate small muted">${esc(short(it.date))}</span>
    <button class="linkish cdesc" data-act="edit-item" data-id="${esc(it.id)}" title="${esc(it.desc)}">${esc(it.desc)}${it.details ? ` <span class="muted" style="font-weight:400">${esc(it.details)}</span>` : ""}</button>
    <span class="chip">${esc(SOURCES[it.src] || it.src)}</span>
    <select class="input csel" data-act="cpick" data-id="${esc(it.id)}" aria-label="Where it goes">${opts}</select>
    <span class="camt num ${it.flow>0?"in":""}">${it.flow>0?"+"+money(it.flow):money(-it.flow)}</span>
    <button class="btn danger sm" data-act="deny" data-id="${esc(it.id)}" title="Deny (D)">✕</button><button class="btn sm" data-act="confirm" data-id="${esc(it.id)}" title="Confirm (C)">✓</button>
  </div></article>`;
}
function groupCard(g, gk, compact){
  const ids = g.map(i => i.id).join(","), total = r2(g.reduce((a, i) => a + Math.abs(i.flow), 0)), first = g[0];
  const same = g.every(i => i.fund === first.fund) ? first.fund : null, picked = S.rsel && g.every(i => S.rsel.has(i.id)), out = first.flow < 0;
  const ck = S.rsel ? `<input type="checkbox" class="rck" data-rselg="${esc(ids)}" ${picked ? "checked" : ""} aria-label="Select all ${g.length}">` : "";
  if (compact){
    const opts = (same ? [] : [["","Mixed"]]).concat(fundOptsFor(first.flow)).map(([v,l]) => `<option value="${v}" ${(same||"")===v?"selected":""}>${l}</option>`).join("");
    return `<article class="rv cmp grp ${picked ? "picked" : ""}" data-rid="${esc(first.id)}" data-gids="${esc(ids)}" data-gk="${esc(gk)}"><div class="crow">${ck}
      <span class="cdate small muted">${esc(short(first.date))}</span>
      <button class="linkish cdesc" data-act="gexp" data-k="${esc(gk)}" title="Show each one">${esc(first.desc)} <span class="chip">×${g.length}</span></button>
      <span class="chip">${esc(SOURCES[first.src] || first.src)}</span>
      <select class="input csel" data-act="gcpick" data-ids="${esc(ids)}" aria-label="Where they go">${opts}</select>
      <span class="camt num ${out?"":"in"}">${out?"":"+"}${money(total)}</span>
      <button class="btn danger sm" data-act="gdeny" data-ids="${esc(ids)}" title="Deny all ${g.length}">✕</button><button class="btn sm" data-act="gconfirm" data-ids="${esc(ids)}" title="Confirm all ${g.length}">✓</button>
    </div></article>`;
  }
  return `<article class="rv grp ${picked ? "picked" : ""}" data-rid="${esc(first.id)}" data-gids="${esc(ids)}" data-gk="${esc(gk)}">
    <div class="top">${ck}<div class="mid"><div class="desc">${esc(first.desc)} <span class="chip">×${g.length}</span></div><div class="meta">${esc(short(first.date))} • <span class="chip">${esc(SOURCES[first.src]||first.src)}</span> • ${g.map(i => money(Math.abs(i.flow))).join(", ")}</div></div>
    <div class="amt num ${out?"":"in"}">${out?"":"+"}${money(total)}</div></div>
    <div class="seg" role="group" aria-label="Where they go" style="margin:12px 0">${fundOptsFor(first.flow).map(([f, l]) => `<button data-act="gpick" data-ids="${esc(ids)}" data-fund="${f}" aria-pressed="${same===f}"><span class="sw" style="background:${FUNDS[f].color}"></span>${l}</button>`).join("")}</div>
    <div class="row" style="justify-content:space-between"><span class="small muted">${g.length} charges from the same place on the same day</span>
    <div class="acts"><button class="btn danger sm" data-act="gdeny" data-ids="${esc(ids)}">Deny all ${g.length}</button><button class="btn ghost sm" data-act="gexp" data-k="${esc(gk)}">Show each</button><button class="btn sm" data-act="gconfirm" data-ids="${esc(ids)}">Confirm all ${g.length}</button></div></div>
  </article>`;
}
function viewReview(){
  fixWaitingDirections(); amzScrub();
  const items = visibleReview();
  const dups = S.inbox.items.filter(i => i.status === "dup");
  const multi = (S.rsort || "new") === "new" && new Set(items.map(i => periodFor(i.date))).size > 1, latestP = periodList().slice(-1)[0];
  const head = `${items.length && matchMedia("(max-width:899px)").matches && !S.rsel ? `<p class="small muted" style="margin:0 0 8px">Tip: swipe a charge right to confirm, left to deny.</p>` : ""}<div class="topbar"><h1>Review</h1><button class="btn ghost sm desk-only" data-act="compact-toggle">${isCompact() ? "Roomy view" : "Compact view"}</button></div>${items.length ? `<p class="small muted kbd-hint" style="margin:-8px 0 12px">Keyboard: ↑ ↓ move, C confirm, D deny, E edit (or open a group), U undo. Pick a fund: P Personal, G Gas, B Debt, S Savings, I Extra income, F Refund, Y Paycheck, X Skip. Space selects in Select mode.</p>` : ""}`;
  const den = deniedNow().sort((a,b) => b.date.localeCompare(a.date));
  const deniedHtml = den.length ? `<details class="dups"><summary>Denied this paycheck (${den.length})</summary>${den.map(it => `<article class="rv"><div class="top"><div class="mid"><div class="desc">${esc(it.desc)}</div><div class="meta">${esc(short(it.date))} • <span class="chip">${esc(SOURCES[it.src]||it.src)}</span></div></div><div class="amt num ${it.flow>0?"in":""}">${it.flow>0?"+"+money(it.flow):money(-it.flow)}</div></div><div class="acts" style="margin-top:10px"><button class="btn sm" data-act="restore-denied" data-id="${esc(it.id)}">Restore to Review</button></div></article>`).join("")}</details>` : "";
  if (!items.length && !dups.length) return head + autoLogPanel() + deniedHtml + `<div class="list"><div class="empty"><h3>All caught up</h3>Import a statement and new charges will show up here for you to confirm.<div style="margin-top:14px"><button class="btn" data-tab="import">Import a statement</button></div></div></div>` + deniedHtml;
  const compact = isCompact();
  const gkey = it => [it.date, it.src, norm(it.orig || it.desc), it.flow < 0 ? "o" : "i"].join("|");
  const groups = {}; items.forEach(it => (groups[gkey(it)] = groups[gkey(it)] || []).push(it));
  const emitted = new Set();
  const body = items.map((it, ix) => {
    const pIn = periodFor(it.date), gk = gkey(it), grp = groups[gk];
    const hdr = multi && (ix === 0 || periodFor(items[ix-1].date) !== pIn) ? `<h3 style="margin:${ix?22:4}px 0 8px">${pIn === latestP ? "This paycheck" : "Past paycheck"}: ${esc(short(pIn))} to ${esc(short(minIso(periodEnd(pIn), todayIso())))} <span class="muted small">(${items.filter(x => periodFor(x.date) === pIn).length})</span>${S.rsel ? ` <button class="btn ghost sm" style="min-height:30px;padding:3px 10px;margin-left:6px" data-act="rsel-period" data-p="${esc(pIn)}">Select these</button>` : ""}</h3>` : "";
    const where = it.fund === "paycheck" ? `Starts a new paycheck on ${short(it.date)}` : it.fund === "skip" ? "Won’t be counted" : pIn ? `Goes in the ${short(pIn)} paycheck${S.periods[pIn] && S.periods[pIn].closed ? " (closed)" : ""}` : "";
    const picked = S.rsel && S.rsel.has(it.id);
    if (grp.length > 1 && !(S.rexp && S.rexp.has(gk))){ if (emitted.has(gk)) return ""; emitted.add(gk); return hdr + groupCard(grp, gk, compact); }
    const ghead = grp.length > 1 && grp[0] === it ? `<div class="row" style="justify-content:space-between;margin:6px 0"><b class="small">${esc(it.desc)} ×${grp.length}, ${esc(short(it.date))}</b><button class="btn ghost sm" data-act="gexp" data-k="${esc(gk)}">Group them again</button></div>` : "";
    if (compact) return hdr + ghead + compactRow(it, picked);
    return hdr + ghead + `<article class="rv ${picked ? "picked" : ""}" data-rid="${esc(it.id)}">
      ${isNewItem(it) ? `<span class="chip" style="background:var(--income);color:#fff;float:right;margin-left:6px">New</span>` : ""}${it.early ? `<span class="chip" style="float:right;margin-left:6px">Sent early, was pending</span>` : ""}<div class="top">${S.rsel ? `<input type="checkbox" class="rck" data-rsel="${esc(it.id)}" ${picked ? "checked" : ""} aria-label="Select ${esc(it.desc)}">` : ""}<div class="mid"><button class="desc linkish" data-act="edit-item" data-id="${esc(it.id)}" aria-label="Rename or add details">${esc(it.desc)}<span class="pen" aria-hidden="true">✎</span></button>${it.details?`<div class="details">${esc(it.details)}</div>`:""}<div class="meta">${esc(short(it.date))} • <span class="chip">${esc(SOURCES[it.src]||it.src)}</span></div></div>
      <div class="amt num ${it.flow>0?"in":""}">${it.flow>0?"+"+money(it.flow):money(-it.flow)}</div></div>
      ${fundSeg(it)}
      <div class="row" style="justify-content:space-between"><span class="small muted">${esc(where)} • <button class="linkish small" data-act="why" data-id="${esc(it.id)}" style="font-weight:400;text-decoration:underline">Why this guess?</button></span>
      <div class="acts"><button class="btn danger sm" data-act="deny" data-id="${esc(it.id)}">Deny</button><button class="btn ghost sm" data-act="edit-item" data-id="${esc(it.id)}">Edit</button><button class="btn sm" data-act="confirm" data-id="${esc(it.id)}">Confirm</button></div></div>
      ${it.note?`<div class="note">${esc(it.note)}</div>`:""}
      ${(() => { const n = (S.settings.merchantNotes || {})[merchantOf(it)]; return n ? `<div class="note">📝 ${esc(n)}</div>` : ""; })()}
      ${(() => { const ch = canceledHit(it); return ch ? `<div class="note" style="background:var(--debt);color:#fff;font-weight:700">⚠ You canceled ${esc(ch.name)} on ${esc(short(ch.when))}, but it charged you again.</div>` : ""; })()}
    </article>`;
  }).join("");
  const dupHtml = dups.length ? `<details class="dups"><summary>${dups.length} hidden as duplicates</summary><p class="small" style="margin:0 0 8px"><button class="btn ghost sm" data-act="open-merges">Check all merges</button></p>${dups.map(it => `<article class="rv"><div class="top"><div class="mid"><div class="desc">${esc(it.desc)}</div><div class="meta">${esc(short(it.date))} • <span class="chip">${esc(SOURCES[it.src]||it.src)}</span></div></div><div class="amt num">${money(Math.abs(it.flow))}</div></div><div class="note">${esc(it.dupNote||"Matches another charge")}</div><div class="acts" style="margin-top:10px"><button class="btn ghost sm" data-act="dismiss-dup" data-id="${esc(it.id)}">It’s a duplicate</button><button class="btn sm" data-act="undup" data-id="${esc(it.id)}">Not a duplicate</button></div></article>`).join("")}</details>` : "";
  if (S.rsel) for (const id of [...S.rsel]) if (!items.some(i => i.id === id)) S.rsel.delete(id);
  const n = S.rsel ? S.rsel.size : 0;
  const setOpts = [["","Set selected to…"],["personal","Personal"],["gas","Gas"],["debt","Debt"],["savings","Moved to savings"],["income","Extra income"],["refund","Refund"],["skip","Skip"]].map(([k,l]) => `<option value="${k}">${l}</option>`).join("");
  const bar = !items.length ? `<p class="muted">Nothing left to review.</p>` : S.rsel ? `<div class="selbar">
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><b>${n} selected</b><span class="row"><button class="btn ghost sm" data-act="rsel-all">${n === items.length ? "Clear" : "Select all " + items.length}</button><button class="btn ghost sm" data-act="rsel-done">Done</button></span></div>
      <div class="row"><select class="input" data-act="rsel-set" style="width:auto;min-height:38px;padding:6px 10px" ${n ? "" : "disabled"} aria-label="Set where the selected charges go">${setOpts}</select><button class="btn sm" data-act="rsel-confirm" ${n ? "" : "disabled"}>Confirm ${n || ""}</button><button class="btn danger sm" data-act="rsel-deny" ${n ? "" : "disabled"}>Deny ${n || ""}</button></div>
    </div>` : `<div class="bulk"><span class="muted">${items.length} to review. The pre-selected choice is my best guess, and it learns from what you pick.</span><span class="row" style="gap:8px"><button class="btn ghost" data-act="rsel-start">Select</button><button class="btn yellow" data-act="confirm-all">Confirm all ${items.length}</button><button class="btn danger" data-act="deny-all">Deny all ${items.length}</button></span></div>`;
  return head + reviewControls() + autoLogPanel() + bar + body + dupHtml + deniedHtml;
}

/* ---------- import ---------- */
function viewImport(){
  const srcBtns = [["auto","Detect automatically"],["paypal_mc","PayPal Mastercard"],["paypal","PayPal activity"],["chase_bank","Chase checking"],["chase_amazon","Chase Amazon card"],["other","Other"]]
    .map(([k,l]) => `<button data-act="src" data-src="${k}" aria-pressed="${S.importSource===k}">${l}</button>`).join("");
  const accept = ".csv,.pdf,text/csv,application/pdf" + (sampleImages ? ",image/*" : "");
  const imps = S.imports.map(viewImportCard).join("");
  return `<div class="topbar"><h1>Import</h1></div>
  <p class="muted" style="margin:0 0 10px">Pick where the statement came from, then add the file. Everything lands in Review first, so nothing counts until you confirm it.</p>
  <div class="seg">${srcBtns}</div>
  <label class="drop" id="drop"><input type="file" id="fileIn" multiple accept="${accept}"><b>Choose statement files</b><span class="muted">CSV works best. PDF statements are read too, but check those amounts in Review.</span></label>
  <p style="margin:-4px 0 10px"><button class="btn ghost sm" data-act="paste-open">Paste text instead (PayPal activity page)</button></p>
  ${imps}
  ${(S.inbox.importLog || []).length ? `<p style="margin:14px 0 0"><button class="btn ghost sm" data-act="open-imports">Import history (${S.inbox.importLog.length})</button></p>` : ""}
  <div class="help">
    <details><summary>Chase checking or Chase Amazon card</summary><p>On chase.com, open the account, choose Download account activity, pick CSV and the date range. The app also reads the monthly PDF statement.</p></details>
    <details><summary>PayPal activity</summary><p>On paypal.com go to Activity, then Statements, then Activity download (the exact menu name can vary). Choose CSV. Purchases that also show on a card or Chase are matched and hidden as duplicates automatically.</p></details>
    <details><summary>PayPal Cashback Mastercard</summary><p>Sign in to the card account, open your activity or statements, and download a CSV if offered, otherwise the PDF statement. If charges come in looking like refunds, use “Flip signs” on that file.</p></details>
    <details><summary>How duplicates are caught</summary><p>A charge is hidden as a duplicate when the same amount shows up within 4 days on another account or is already in one of your paychecks. Importing the same file twice is ignored too. You can always tap “Not a duplicate.”</p></details>
  </div>`;
}
function viewImportCard(r){
  if (r.state === "parsing") return `<div class="imp"><b>${esc(r.name)}</b><div class="muted small" style="margin-top:6px"><span class="spinner"></span> ${esc(r.msg||"Reading…")}</div></div>`;
  if (r.state === "error") return `<div class="imp"><b>${esc(r.name)}</b><div class="small" style="margin-top:6px;color:var(--neg)">${esc(r.msg)}</div><div class="acts row" style="margin-top:10px"><button class="btn ghost sm" data-act="imp-remove" data-id="${r.id}">Remove</button></div></div>`;
  const items = r.items.map(i => ({...i, flow: r.flip ? -i.flow : i.flow}));
  const nPay = items.filter(i => i.pay || isCardPayment({...i, src: r.src})).length;
  const dates = items.map(i => i.date).sort();
  const out = items.filter(i => i.flow < 0).reduce((a,i)=>a-i.flow,0), inn = items.filter(i=>i.flow>0).reduce((a,i)=>a+i.flow,0);
  const prev = items.slice(0,6).map(i => `<tr><td class="num">${short(i.date)}</td><td>${esc(i.desc)}</td><td class="num" style="color:${i.flow>0?"var(--pos)":"inherit"}">${i.flow>0?"+"+money(i.flow):money(-i.flow)}</td></tr>`).join("");
  const srcSel = Object.entries(SOURCES).filter(([k]) => !["manual","sheet"].includes(k)).map(([k,l]) => `<option value="${k}" ${r.src===k?"selected":""}>${l}</option>`).join("");
  if (r.state === "added") return `<div class="imp"><b>${esc(r.name)}</b><div class="small muted" style="margin-top:4px">${esc(r.msg)}</div><div class="row" style="margin-top:10px"><button class="btn sm" data-tab="review">Go to Review</button><button class="btn ghost sm" data-act="imp-remove" data-id="${r.id}">Clear</button></div></div>`;
  return `<div class="imp">
    <div class="row" style="justify-content:space-between"><b>${esc(r.name)}</b><select class="input" style="width:auto;min-height:38px;padding:6px 10px" data-act="imp-src" data-id="${r.id}" aria-label="Statement source">${srcSel}</select></div>
    <div class="small muted" style="margin-top:6px">${items.length} transactions${dates.length?`, ${short(dates[0])} to ${short(dates[dates.length-1])}`:""}. <span class="num">${money(out)}</span> out, <span class="num">${money(inn)}</span> in. ${esc(r.how||"")}${nPay ? ` ${nPay} card payment${nPay>1?"s":""} will be left out.` : ""}</div>
    <div class="tablewrap"><table>${prev}</table></div>
    ${items.length>6?`<div class="small muted" style="margin-top:6px">and ${items.length-6} more</div>`:""}
    <div class="row" style="margin-top:12px;justify-content:flex-end">
      <button class="btn ghost sm" data-act="imp-flip" data-id="${r.id}">Flip signs</button>
      <button class="btn ghost sm" data-act="imp-remove" data-id="${r.id}">Remove</button>
      <button class="btn sm" data-act="imp-add" data-id="${r.id}" ${items.length?"":"disabled"}>Send to Review</button>
    </div></div>`;
}

/* ---------- trends ---------- */
function viewTrends(){
  const list = periodList();
  if (!list.length) return `<div class="topbar"><h1>Trends</h1></div><div class="list"><div class="empty"><h3>No paychecks yet</h3>Trends appear after your first paycheck.</div></div>`;
  const n = S.range === "all" ? list.length : Math.min(list.length, +S.range);
  const ps = list.slice(-n);
  const cs = ps.map(p => { const c = calc(p); return {p, ...c, personalBudget: r2(c.personalBudget - c.carry)}; });
  const saved = cs.reduce((a,c)=>a+c.savings,0), spent = cs.reduce((a,c)=>a+c.personalSpent+c.gasSpent+c.debtSpent,0), extra = cs.reduce((a,c)=>a+c.extra,0);
  const W = 640, H = 220, padL = 44, padB = 26, bw = (W - padL - 10) / cs.length;
  const max = Math.max(1, ...cs.map(c => Math.max(c.personalSpent, c.personalBudget))) * 1.08;
  const y = v => H - padB - (Math.max(0, v) / max) * (H - padB - 10);
  const ticks = [0, max/2, max].map(v => `<line x1="${padL}" x2="${W-6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${padL-6}" y="${y(v)+4}" text-anchor="end">${money0(v)}</text>`).join("");
  const bars = cs.map((c,i) => {
    const x = padL + i*bw + bw*0.18, w = bw*0.64, over = c.personalSpent > c.personalBudget;
    return `<rect x="${x}" y="${y(Math.max(0,c.personalSpent))}" width="${w}" height="${Math.max(0, H-padB-y(Math.max(0,c.personalSpent)))}" rx="3" fill="${over?"var(--debt)":"var(--personal)"}"><title>${short(c.p)}: ${money(c.personalSpent)} of ${money(c.personalBudget)}</title></rect><line x1="${x-2}" x2="${x+w+2}" y1="${y(c.personalBudget)}" y2="${y(c.personalBudget)}" stroke="var(--ink)" stroke-width="2.5"/>${(cs.length<=12||i%2===0)?`<text x="${x+w/2}" y="${H-8}" text-anchor="middle">${short(c.p)}</text>`:""}`;
  }).join("");
  const catTot = {}, merch = {};
  ps.forEach(p => (S.periods[p].txns||[]).filter(t => t.fund === "personal").forEach(t => {
    const k = category(t); catTot[k] = (catTot[k]||0) + (+t.amount||0);
    const m = merchantOf(t); merch[m] = (merch[m]||0) + (+t.amount||0);
  }));
  const cats = Object.entries(catTot).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  const cmax = Math.max(1, ...cats.map(c=>c[1]));
  const tops = Object.entries(merch).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,8);
  const rng = [["3","3 paychecks"],["6","6"],["12","12"],["all","All"]].map(([k,l]) => `<button data-act="range" data-r="${k}" aria-pressed="${S.range===k}">${l}</button>`).join("");
  return `<div class="topbar"><h1>Trends</h1><span class="row" style="gap:6px"><button class="btn ghost sm" data-act="open-charts">More charts</button><button class="btn ghost sm" data-act="open-cattime">Category over time</button><button class="btn ghost sm" data-act="open-subs">Subscriptions</button><button class="btn ghost sm" data-act="open-compare">Compare paychecks</button><button class="btn ghost sm" data-act="open-year">Year in review</button></span></div>
  <div class="seg">${rng}</div>
  <div class="stats">
    <div class="stat"><div class="v num" style="color:var(--pos)">${money0(saved)}</div><div class="k">Saved</div></div>
    <div class="stat"><div class="v num">${money0(spent)}</div><div class="k">Spent</div></div>
    <div class="stat"><div class="v num">${money0(extra)}</div><div class="k">Extra income</div></div>
  </div>
  <div class="panel"><h3>Personal spending per paycheck</h3><p class="small muted" style="margin:2px 0 8px">Bars are what you spent. The black line is what you had to spend after any overspending carried in. Red bars went over.</p>
    <div class="tablewrap"><svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Personal spending per paycheck">${ticks}${bars}</svg></div></div>
  <div class="panel"><h3 style="margin-bottom:8px">Where personal money went</h3>${cats.length?cats.map(([k,v]) => `<div class="cat"><span>${esc(k)}</span><span class="b"><i style="width:${v/cmax*100}%"></i></span><span class="num">${money0(v)}</span></div>`).join(""):'<p class="muted">No personal spending in this range.</p>'}</div>
  <div class="panel"><h3 style="margin-bottom:8px">Top places</h3>${tops.map(([k,v]) => `<div class="cat" style="grid-template-columns:1fr auto"><span style="text-transform:capitalize">${esc(k)}</span><span class="num">${money(v)}</span></div>`).join("")||'<p class="muted">Nothing yet.</p>'}</div>`;
}

/* ---------- settings ---------- */
function syncPanel(){
  const cfg = fbConfig(), last = lsGet("payday-drive-last");
  if (!cfg) return `<div class="panel"><h2 style="margin-bottom:6px">Sync and Google Drive backup</h2>
    <p class="muted" style="margin:0 0 12px">Use Payday on your phone and computer with the same data, and back it up to Google Drive every day. It uses a free Firebase project in your own Google account. Follow the setup guide, then paste the <b style="color:var(--ink)">firebaseConfig</b> block here.</p>
    <textarea class="input" id="fb-cfg" placeholder="const firebaseConfig = {&#10;  apiKey: &quot;…&quot;,&#10;  authDomain: &quot;…&quot;,&#10;  …&#10;};"></textarea>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="fb-save">Save setup</button></div></div>`;
  if (!FB.user) return `<div class="panel"><h2 style="margin-bottom:6px">Sync and Google Drive backup</h2>
    <div class="status off"><i></i>Not signed in</div>
    <p class="muted" style="margin:8px 0 12px">Sign in with the same Google account on every device. Whatever is on this device gets combined with your other devices, so nothing is lost.</p>
    <div class="row"><button class="btn yellow" data-act="fb-signin">Sign in with Google</button><button class="btn ghost" data-act="fb-remove">Remove setup</button></div></div>`;
  const snaps = cloudSnaps === "loading" ? `<p class="muted"><span class="spinner"></span> Loading…</p>` : Array.isArray(cloudSnaps) ? (cloudSnaps.length ? `<div class="list" style="margin-top:10px">${cloudSnaps.map(c => `<div class="tx" style="cursor:default"><span class="mid"><span class="d" style="display:block">${esc(new Date(c.at).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}))}</span><span class="c">${c.id.startsWith("undo-") ? "Saved before a restore" : c.id.startsWith("day-") ? "Daily backup" : "Device data before syncing"}</span></span><button class="btn ghost sm" data-act="snap-restore" data-id="${esc(c.id)}">Restore</button></div>`).join("")}</div>` : `<p class="muted">No backups yet. The first one is made today.</p>`) : `<button class="btn ghost sm" data-act="snaps" style="margin-top:4px">Show daily backups</button>`;
  return `<div class="panel"><h2 style="margin-bottom:6px">Sync and Google Drive backup</h2>
    <div class="status"><i></i>Syncing as ${esc(FB.user.email || "you")}</div>
    <div class="small muted" style="margin-top:4px" data-sync>${syncDot()} ${syncLabel()}</div>
    <p class="muted" style="margin:8px 0 12px">Changes show up on your other devices within seconds. It keeps working offline and catches up when you’re back online.</p>
    <div class="row"><button class="btn ghost sm" data-act="fb-link">Copy link for another device</button><button class="btn ghost sm" data-act="fb-signout">Sign out</button></div>
    <h3 style="margin:18px 0 6px">Google Drive</h3>
    <p class="muted" style="margin:0 0 10px">${driveOn() ? `A dated copy goes in the “Payday backups” folder in your Drive once a day, the first time you tap in the app. If Google pops up for a second, that’s it getting permission. The last 60 days are kept. Last Drive backup: ${last ? short(last) : "not yet"}.` : "Daily Drive backups are off."}</p>
    ${(() => { const w = backupWarning(); return w ? `<div class="notice" style="color:var(--neg);margin:0 0 10px">⚠ ${esc(w)}</div>` : ""; })()}
    ${S.bcheck && !S.bcheck.busy ? `<div class="notice" style="margin:0 0 10px">${S.bcheck.ok ? "✅" : "⚠"} ${S.bcheck.msg}</div>` : ""}
    <div class="row">${driveOn() ? `<button class="btn sm" data-act="drive-now" ${driveBusy?"disabled":""}>${driveBusy ? '<span class="spinner"></span> Backing up' : "Back up to Drive now"}</button><button class="btn ghost sm" data-act="drive-check" ${S.bcheck && S.bcheck.busy ? "disabled" : ""}>${S.bcheck && S.bcheck.busy ? '<span class="spinner"></span> Checking' : "Check my backups"}</button><button class="btn ghost sm" data-act="drive-off">Turn off</button>` : `<button class="btn sm" data-act="drive-on">Turn on daily Drive backups</button>`}</div>
    <h3 style="margin:18px 0 6px">LifeBud</h3>
    <p class="muted" style="margin:0 0 10px">If you use LifeBud, it can show this paycheck, goals, Review count, upcoming subscriptions and your live account balances. Payday saves a small summary (numbers plus subscription, bill, category and bank account names) in your Firebase, and LifeBud reads it. Tap the first button, then paste the code into LifeBud under Settings > Payday. Treat the code like a password: it lets LifeBud read your Payday data.</p>
    <div class="row"><button class="btn ghost sm" data-act="lb-code">Copy LifeBud code</button><button class="btn ghost sm" data-act="lb-now">Update summary now</button></div>
    <h3 style="margin:18px 0 6px">Undo a mistake</h3>
    <p class="muted" style="margin:0 0 8px">A copy is also saved in your Firebase project once a day (last 30 days). Go back to one if something gets deleted by accident.</p>
    ${snaps}</div>`;
}
function viewSettings(){
  const st = S.settings, pct = v => Math.round(v*10000)/100;
  const nRules = Object.keys(S.rules.map||{}).length;
  return `<div class="topbar"><h1>Settings</h1><span class="row" style="gap:6px"><button class="btn ghost sm" data-act="open-help">Help</button><button class="btn ghost sm" data-act="jump" aria-label="Jump anywhere">Jump to…</button></span></div>
  <input class="input" id="setq" type="search" placeholder="Search settings, like “merge” or “backup”" value="${esc(S.setq || "")}" style="margin-bottom:12px" autocomplete="off">
  <div class="panel"><h2 style="margin-bottom:6px">Update the app</h2>
    <p class="muted" style="margin:0 0 12px">Choose the Payday-app.zip you were given and it’s published to your site for you. On your phone, it’s more reliable to share the zip to Payday: tap it in the Claude app or Files, tap <b style="color:var(--ink)">Share</b>, then pick <b style="color:var(--ink)">Payday</b>.</p>
    <label class="field"><span>GitHub repo</span><input class="input" id="gh-repo" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="yourname/payday" value="${esc(ghCfg().repo || ghGuessRepo())}"></label>
    <label class="field"><span>GitHub token</span><input class="input" id="gh-token" type="password" autocapitalize="off" autocomplete="off" placeholder="Paste once, saved on this device only" value="${esc(ghCfg().token || "")}"></label>
    <details style="margin:0 0 14px"><summary class="small muted">How to get a token (one time)</summary><ol class="small muted" style="margin:8px 0 0;padding-left:18px;line-height:1.6"><li>On GitHub: Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.</li><li>Repository access: Only select repositories, then pick your Payday repo.</li><li>Permissions > Repository permissions > Contents: Read and write.</li><li>Generate, copy it, and paste it above. Anyone with this token can change that repo, so don’t share it.</li></ol></details>
    <div class="row">
      <label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">Choose update zip<input type="file" id="updateIn" accept="*/*" style="position:absolute;width:1px;height:1px;opacity:0"></label>
      <button class="btn ghost" data-act="gh-refresh">Refresh app</button>
    </div>
  </div>
  <div class="panel"><h2 style="margin-bottom:12px">How each paycheck is split</h2>
    <div class="grid2">
      <label class="field"><span>Personal %</span><input class="input num" id="s-personal" inputmode="decimal" value="${pct(st.personalPct)}"></label>
      <label class="field"><span>Savings %</span><input class="input num" id="s-savings" inputmode="decimal" value="${pct(st.savingsPct)}"></label>
      <label class="field"><span>Gas per paycheck ($)</span><input class="input num" id="s-gas" inputmode="decimal" value="${st.gasBudget}"></label>
      <label class="field"><span>Debt % if needed</span><input class="input num" id="s-debt" inputmode="decimal" value="${pct(st.debtPct)}"></label>
    </div>
    <div class="grid2">
      <label class="field"><span>Extra income to savings %</span><input class="input num" id="s-extra" inputmode="decimal" value="${pct(st.extraSavingsPct)}"></label>
      <label class="field"><span>Extra income to gas %</span><input class="input num" id="s-extragas" inputmode="decimal" value="${pct(st.extraGasPct || 0)}"></label>
      <label class="field" style="grid-column:1/-1"><span>Leftover Personal money: % sent to savings</span><input class="input num" id="s-leftsave" inputmode="decimal" value="${pct(st.leftoverSavePct || 0)}"><small>When a paycheck ends with Personal money left, this share is added to savings to move and the rest rolls into the next paycheck. Applies from the ${esc(short(st.leftoverFrom || "2026-10-16"))} paycheck on.</small></label>
      <label class="field" style="grid-column:1/-1"><span>Your name on PayPal</span><input class="input" id="s-selfname" value="${esc(st.selfName || "")}" placeholder="First Last"><small>Payments to this name (like sending to your savings PayPal) come in as Moved to savings.</small></label>
      <label class="field" style="grid-column:1/-1"><span>Track moving savings starting with</span><select class="input" id="s-savestart">${periodList().slice().reverse().map(p => `<option value="${p}" ${p===savingsStart()?"selected":""}>${short(p)} paycheck</option>`).join("")}</select><small>Savings you owe from this paycheck on must be marked as moved. Earlier paychecks are left alone.</small></label>
    </div>
    <p class="small muted" style="margin:-4px 0 14px">The rest of extra income (${pct(1 - st.extraSavingsPct - (st.extraGasPct || 0))}%) goes to Personal money.</p>
    <button class="btn" data-act="save-settings">Save split</button>
  </div>
  ${syncPanel()}
  <div class="panel"><h2 style="margin-bottom:6px">Install on your phone</h2>
    <p class="muted" style="margin:0 0 12px">${installEvt ? "Add Payday to your home screen so it opens like any other app, even offline." : "In Chrome, tap ⋮ then <b style=\"color:var(--ink)\">Add to Home screen</b> (or Install app). In Samsung Internet, tap ☰ then <b style=\"color:var(--ink)\">Add page to</b>, then Home screen."}</p>
    ${installEvt ? '<button class="btn yellow" data-act="install">Install app</button>' : ""}
    ${store.cloud ? "" : `<div class="notice">Until you turn on sync, your data is saved only in this browser on this device, so keep backups.</div>`}
  </div>
  <div class="panel"><h2 style="margin-bottom:6px">Your data</h2>
    <p class="muted" style="margin:0 0 12px">${periodList().length} paychecks, ${periodList().reduce((a,p)=>a+(S.periods[p].txns||[]).length,0)} transactions, ${nRules} learned merchant${nRules===1?"":"s"}. Last backup: ${lastBackup() ? short(lastBackup()) : "never"}.</p>
    <div class="row">
      <button class="btn" data-act="backup">Back up now</button>
      <label class="btn ghost" style="display:inline-flex;align-items:center;cursor:pointer">Restore from backup<input type="file" id="restoreIn" accept="*/*" style="position:absolute;width:1px;height:1px;opacity:0"></label>
      <button class="btn ghost" data-act="rp-open">Restore one paycheck</button>
      <button class="btn ghost" data-act="${DEMO ? "demo-end" : "demo-start"}">${DEMO ? "Exit demo" : "Try demo mode"}</button>
    </div>
    ${storageMeter()}
    <p class="small muted" style="margin:12px 0 0">A backup is one file. Keep a copy in Google Drive or email it to yourself. To move your data to another phone or computer, back up here and restore it there.</p>
  </div>
  <div class="panel"><h2 style="margin-bottom:6px">Tools</h2>
    <div class="row"><button class="btn ghost" data-act="open-rules">Your rules (${ruleCount()})</button><button class="btn ghost" data-act="open-cats">Your categories</button><button class="btn ghost" data-act="open-tags">Tags</button><button class="btn ghost" data-act="open-merge">Merge merchant names</button><button class="btn ghost" data-act="recon-open">Match a statement</button><button class="btn ghost" data-act="open-health">Health check${(() => { const n = healthIssues().length; return n ? ` (${n})` : ""; })()}</button><button class="btn ghost" data-act="open-history">Change history</button><button class="btn ghost" data-act="open-merges">Check merges</button><button class="btn ghost" data-act="xlsx-open">Export like my spreadsheet (.xlsx)</button><button class="btn ghost" data-act="rcpt-zip-open">Download receipts</button><button class="btn ghost" data-act="export">Export to spreadsheet (CSV)</button><button class="btn ghost" data-act="sheets-export">Export to Google Sheets</button>${nRules?'<button class="btn ghost" data-act="clear-rules">Forget learned merchants</button>':""}</div>
  </div>
  ${privacyPanel()}
  <div class="panel"><h2 style="margin-bottom:6px">Appearance</h2>
    <div class="small muted" style="margin:0 0 6px">Colors</div>
    <div class="seg" style="margin-bottom:12px">${[["auto","Match phone"],["light","Light"],["dark","Dark"]].map(([k,l]) => `<button data-act="theme" data-t="${k}" aria-pressed="${(document.documentElement.dataset.theme||"auto")===k}">${l}</button>`).join("")}</div>
    <div class="small muted" style="margin:12px 0 6px">Text size (this device)</div>
    <div class="seg">${[["0.9","Small"],["1","Normal"],["1.15","Large"],["1.3","Extra large"]].map(([k,l]) => `<button data-act="textsize" data-z="${k}" aria-pressed="${(lsGet("payday-zoom") || "1") === k}">${l}</button>`).join("")}</div>
    <div class="small muted" style="margin:16px 0 6px">Paycheck screen (left column order and what shows)</div>
    <div class="list" style="padding:0">${homeOrder().map((k, i) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:8px 12px;border-top:1px solid var(--line)"><label class="row" style="gap:10px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" data-hshow="${k}" style="width:20px;height:20px" ${homeHidden(k) ? "" : "checked"}><span>${HOME_PARTS[k]}</span></label><span class="row" style="gap:4px;flex-wrap:nowrap"><button class="iconbtn" data-act="hmove" data-k="${k}" data-d="-1" ${i === 0 ? "disabled" : ""} style="width:32px;height:32px" aria-label="Move up">↑</button><button class="iconbtn" data-act="hmove" data-k="${k}" data-d="1" ${i === homeOrder().length - 1 ? "disabled" : ""} style="width:32px;height:32px" aria-label="Move down">↓</button></span></div>`).join("")}
    ${["filters","row"].map(k => `<label class="row" style="gap:10px;flex-wrap:nowrap;padding:8px 12px;border-top:1px solid var(--line);cursor:pointer"><input type="checkbox" data-hshow="${k}" style="width:20px;height:20px" ${homeHidden(k) ? "" : "checked"}><span>${HOME_PARTS[k]}</span></label>`).join("")}</div>
    <div class="small muted" style="margin:16px 0 6px">Bottom bar (Paycheck and Settings always stay)</div>
    <div class="grid2">${[0,1,2,3].map(i => { const cur = ((S.settings.tabs) || DEFAULT_TABS)[i]; return `<select class="input" data-act="tabslot" data-i="${i}" aria-label="Tab ${i + 2}">${Object.entries(TAB_POOL).filter(([k]) => k !== "home" && k !== "settings").map(([k, l]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${l}</option>`).join("")}</select>`; }).join("")}</div>
  </div>`;
}

/* ---------- app updates: pick the zip, publish it to GitHub ---------- */
const GH_KEY = "payday-gh";
function ghCfg(){ try{ return JSON.parse(localStorage.getItem(GH_KEY)) || {}; }catch(_){ return {}; } }
function ghSet(o){ try{ localStorage.setItem(GH_KEY, JSON.stringify({...ghCfg(), ...o})); }catch(_){} }
function ghRead(){
  const r = document.getElementById("gh-repo"), t = document.getElementById("gh-token");
  const o = {};
  if (r && r.value.trim()) o.repo = r.value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
  if (t && t.value.trim()) o.token = t.value.trim();
  if (Object.keys(o).length) ghSet(o);
  const c = ghCfg(); if (!c.repo && ghGuessRepo()) c.repo = ghGuessRepo();
  return c;
}
function ghGuessRepo(){
  const h = location.hostname; if (!h.endsWith(".github.io")) return "";
  const owner = h.split(".")[0], seg = location.pathname.split("/")[1];
  return owner + "/" + (seg && !/\.\w+$/.test(seg) ? seg : h);
}
async function gh(path, opt = {}){
  const c = ghCfg();
  const res = await fetch("https://api.github.com/repos/" + c.repo + path, {...opt, headers:{Authorization:"Bearer " + c.token, Accept:"application/vnd.github+json", "Content-Type":"application/json"}});
  if (!res.ok){
    let m = ""; try{ m = (await res.json()).message; }catch(_){}
    throw new Error(res.status === 401 ? "GitHub didn’t accept that token." : res.status === 404 ? "GitHub can’t find that repo, or the token doesn’t have access to it." : "GitHub said: " + (m || res.status));
  }
  return res.json();
}
async function unzip(buf){
  const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder();
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
  if (e < 0) throw new Error("That doesn’t look like a zip file.");
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
  for (let k = 0; k < n; k++){
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("That zip file looks damaged.");
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (name.endsWith("/")) continue;
    const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    let data = u8.subarray(ds, ds + csize);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    else if (method !== 0) throw new Error("That zip uses a compression type I can’t read.");
    out.push({name, data});
  }
  return out;
}
async function gitSha(data){
  const h = new TextEncoder().encode("blob " + data.length + "\0"), all = new Uint8Array(h.length + data.length);
  all.set(h); all.set(data, h.length);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-1", all))].map(b => b.toString(16).padStart(2, "0")).join("");
}
function b64(u8){ let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function prepareUpdate(file){
  if (!file || !file.size){ toast("Your phone handed over an empty file (0 bytes). Share the zip to Payday instead: tap it in the Claude app or Files, tap Share, pick Payday. Or rename it in Files and choose it again."); return; }
  const c = ghRead(); if (c.repo) ghSet({repo: c.repo});
  if (!c.repo || !c.token){ toast("Save your GitHub repo and token first."); return; }
  toast("Reading the update…");
  try{
    const files = (await unzip(await file.arrayBuffer())).filter(f => !/(^|\/)(__MACOSX\/|\.DS_Store$)/.test(f.name));
    if (files.length && new Set(files.map(f => f.name.split("/")[0])).size === 1 && files.every(f => f.name.includes("/"))) files.forEach(f => { f.name = f.name.slice(f.name.indexOf("/") + 1); });
    if (!files.some(f => f.name === "index.html")) throw new Error("There’s no index.html at the top of that zip, so I didn’t publish it.");
    const branch = (await gh("")).default_branch;
    const ref = await gh("/git/ref/heads/" + branch);
    const commit = await gh("/git/commits/" + ref.object.sha);
    const tree = await gh("/git/trees/" + commit.tree.sha + "?recursive=1");
    const have = new Map(tree.tree.filter(t => t.type === "blob").map(t => [t.path, t.sha]));
    const changed = [];
    for (const f of files){ const sha = await gitSha(f.data); if (have.get(f.name) !== sha) changed.push({name: f.name, data: f.data, isNew: !have.has(f.name)}); }
    if (!changed.length){ toast("Your site already has all of these files."); return; }
    S.update = {branch, parent: ref.object.sha, baseTree: commit.tree.sha, changed};
    openSheet(`<h2>Publish ${changed.length} changed file${changed.length===1?"":"s"}?</h2>
      <p class="muted" style="margin-bottom:8px">Nothing on your site gets deleted. Your data isn’t touched.</p>
      <div class="small" style="margin-bottom:14px;line-height:1.7">${changed.map(f => `<div>${esc(f.name)}${f.isNew ? ' <span class="muted">(new)</span>' : ""}</div>`).join("")}</div>
      <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="gh-push">Publish</button></div>`);
  }catch(err){ toast(err.message || "Something went wrong reading the update."); }
}
async function pushUpdate(){
  const u = S.update; if (!u) return;
  closeSheet(); toast("Publishing… keep this open.");
  try{
    const entries = [];
    for (const f of u.changed){
      const b = await gh("/git/blobs", {method:"POST", body: JSON.stringify({content: b64(f.data), encoding:"base64"})});
      entries.push({path: f.name, mode:"100644", type:"blob", sha: b.sha});
    }
    const t = await gh("/git/trees", {method:"POST", body: JSON.stringify({base_tree: u.baseTree, tree: entries})});
    const cm = await gh("/git/commits", {method:"POST", body: JSON.stringify({message:"Update Payday from the app", tree: t.sha, parents:[u.parent]})});
    await gh("/git/refs/heads/" + u.branch, {method:"PATCH", body: JSON.stringify({sha: cm.sha})});
    S.update = null;
    openSheet(`<h2>Published</h2><p class="muted">GitHub takes about 2 minutes to put it live. After that, tap Refresh app to load it.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Close</button><button class="btn" data-act="gh-refresh">Refresh app</button></div>`);
  }catch(err){ toast(err.message || "Publishing failed. Nothing was changed on your site."); }
}
async function refreshApp(){
  try{
    const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister()));
    const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k)));
  }catch(_){}
  location.reload();
}

/* ---------- live bank connections (Plaid, through your own private server) ---------- */
const PL = {items: null, busy: "", err: "", pick: null, last: (() => { try{ return JSON.parse(localStorage.getItem("payday-lastpull") || "null"); }catch(e){ return null; } })()};
function plaidPick(){ const per = periodList(); return PL.pick && per.includes(PL.pick) ? PL.pick : per[per.length - 1]; }
const OAUTH_URL = location.search.includes("oauth_state_id") ? location.href : null; // set when a bank sends you back from signing in
const minIso = (a, b) => a < b ? a : b;
const plaidUrl = () => (S.settings.plaidUrl || "").trim();
async function plaidCall(action, body = {}){
  if (!plaidUrl()) throw new Error("Paste your Payday server link first.");
  if (!FB.user) throw new Error("Sign in with Google in Settings first. That’s how your server knows it’s you.");
  const tok = await FB.user.getIdToken();
  let res;
  try{ res = await fetch(plaidUrl(), {method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer " + tok}, body: JSON.stringify({action, ...body})}); }
  catch(_){ throw new Error("Couldn’t reach your server. Check the link, and that setup step 'Allowed origin' matches your site."); }
  let j = {}; try{ j = await res.json(); }catch(_){}
  if (!res.ok) throw new Error(j.error || "Your server said " + res.status + ".");
  return j;
}
function plaidSet(busy, err){ PL.busy = busy || ""; PL.err = err || ""; if (S.view === "accounts" || S.view === "home" || S.view === "plan") render(); }
const balTime = ts => new Date(ts).toLocaleString("en-US", {month: "short", day: "numeric", hour: "numeric", minute: "2-digit"});
// live = true asks each bank for a live balance (Plaid /accounts/balance/get, needs the v53 server). Otherwise it reads the balance Plaid has stored, which can be hours old.
async function plaidLoad(live){
  plaidSet(live ? "Checking your banks for live balances… (a few seconds per bank)" : "Loading your accounts…");
  try{
    let j, older = false;
    if (live){
      try{ j = await plaidCall("balances"); }
      catch(e){ if (/Unknown request/i.test(e.message)){ older = true; j = await plaidCall("items"); } else throw e; }
    } else j = await plaidCall("items");
    PL.items = j.items; cacheBalances();
    if (live){
      const n = j.items.length, k = j.items.filter(it => it.live).length;
      PL.balNote = older ? "Your server is an older version, so these are the balances Plaid had stored (possibly hours old). Update your server to v53 for live balances (README, “Live balances”)."
        : !n ? "" : k === n ? "Checked live with your banks at " + balTime(Date.now()) + "."
        : k ? k + " of " + n + " banks gave a live balance. The rest show the balance Plaid had stored (possibly hours old)."
        : "Your banks couldn’t give live balances right now, so these are the balances Plaid had stored (possibly hours old).";
      toast(older ? "Server needs the v53 update for live balances." : k === n && n ? "Balances checked live." : "Balances refreshed.");
    }
    plaidSet("");
    // Tell LifeBud: rewrite the summary with a fresh time, even if no number changed.
    if (typeof LB !== "undefined") LB.balAt = Date.now();   // so the follow-up send doesn't fetch the balances a second time
    if (store.cloud && typeof lbPublish === "function") lbPublish(true, {skipBalances: true});
  }catch(e){ PL.items = PL.items || []; plaidSet("", e.message); }
}
function plaidAutoLoad(){ if (plaidUrl() && FB.user && PL.items === null && !PL.busy) plaidLoad(); }
function loadPlaidLink(){
  return new Promise((ok, bad) => {
    if (window.Plaid) return ok();
    const sc = document.createElement("script"); sc.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    sc.onload = ok; sc.onerror = () => bad(new Error("Couldn’t load Plaid. Check your connection.")); document.head.appendChild(sc);
  });
}
const plaidRedirect = () => location.origin + location.pathname.replace(/index\.html$/, "");
async function openLink(token, itemId, received){
  await loadPlaidLink();
  const h = Plaid.create({
    token, receivedRedirectUri: received || undefined,
    onSuccess: async (pub) => {
      lsSet("payday-plaid-link", null);
      try{
        if (itemId){ plaidSet("Refreshing…"); await plaidLoad(); toast("Reconnected."); return; }
        plaidSet("Saving the connection…");
        const r = await plaidCall("exchange", {public_token: pub});
        toast(r.institution + " connected. Give it a minute before the first pull.");
        await plaidLoad();
      }catch(e){ plaidSet("", e.message); }
    },
    onExit: (err) => { lsSet("payday-plaid-link", null); plaidSet("", err ? (err.display_message || err.error_message || "") : ""); },
  });
  h.open();
}
async function plaidConnect(itemId){
  try{
    plaidSet("Opening Plaid…");
    const r = await plaidCall("link_token", {itemId: itemId || undefined, redirect: plaidRedirect()});
    lsSet("payday-plaid-link", JSON.stringify({token: r.link_token, itemId: itemId || null}));
    plaidSet("");
    await openLink(r.link_token, itemId);
  }catch(e){ plaidSet("", e.message); }
}
function plaidResumeOAuth(){
  if (!OAUTH_URL || PL.resumed || !FB.user) return;
  PL.resumed = true;
  let saved = null; try{ saved = JSON.parse(lsGet("payday-plaid-link") || "null"); }catch(_){}
  history.replaceState(null, "", location.pathname);
  S.view = "accounts"; render();
  if (!saved) { plaidSet("", "That bank sign-in got interrupted. Tap Connect a bank to try again."); return; }
  openLink(saved.token, saved.itemId, OAUTH_URL).catch(e => plaidSet("", e.message));
}
function plaidGuess(inst, a){
  if (/paypal|synchrony/i.test(inst)) return a.type === "credit" ? "paypal_mc" : "paypal";
  if (/chase/i.test(inst)) return a.type === "credit" ? "chase_amazon" : a.subtype === "checking" ? "chase_bank" : "other";
  return "other";
}
const plaidSrc = (inst, a) => (S.settings.plaidMap || {})[a.id] || plaidGuess(inst, a);
async function plaidPull(){
  const per = periodList();
  if (!per.length){ toast("Add a paycheck first so I know which dates to pull."); return; }
  const start = plaidPick(), end = minIso(periodEnd(start), todayIso()), past = start !== per[per.length - 1];
  plaidSet("Pulling " + short(start) + " to " + short(end) + "…");
  try{
    const res = await plaidCall("sync", {start, end});
    const groups = {}, notes = [], pre = []; let pendingSkipped = 0, total = 0;
    for (const it of res.items){
      if (it.error){
        notes.push(it.institution + (it.error.code === "ITEM_LOGIN_REQUIRED" ? " needs you to log in again" : it.error.code === "PRODUCT_NOT_READY" ? " is still getting ready, try again in a minute" : ": " + it.error.message));
        continue;
      }
      const byId = Object.fromEntries(it.accounts.map(a => [a.id, a]));
      for (const t of it.transactions){
        const a = byId[t.accountId]; if (!a) continue;
        const src = plaidSrc(it.institution, a), desc = (t.merchant || t.name || "Charge").trim();
        if (src === "off"){ pre.push({date: t.date, desc, flow: r2(-t.amount), src: "off", acct: a.name + (a.mask ? " ••" + a.mask : ""), outcome: "off", note: "That account is set to “Don’t pull” below."}); continue; }
        if (t.pending){ pendingSkipped++; pre.push({date: t.date, desc, flow: r2(-t.amount), src, outcome: "pending", note: "Shows up once the bank posts it. Pull again in a day or two."}); continue; }
        (groups[src] = groups[src] || []).push({date: t.date, desc: (t.merchant || t.name || "Charge").trim(), flow: -t.amount});
        total++;
      }
    }
    PL.items = null;
    const rows = pre.slice();
    for (const [src, items] of Object.entries(groups)){
      const r = {id: uid(), name: SOURCES[src] + " (live)", state:"parsing", flip:false, items, src, range: [start, end]};
      S.imports.unshift(r); addImport(r); rows.push(...(r.log || []));
    }
    plaidSet("");
    PL.last = {start, end, at: Date.now(), rows, notes};
    lsSet("payday-lastpull", JSON.stringify(PL.last));
    if (!rows.length) toast(notes.length ? notes.join(". ") + "." : past ? "The bank sent nothing for that paycheck. It may not share history that far back." : "The bank hasn’t sent anything for these dates yet.");
    else pullSheet();
    plaidLoad();
  }catch(e){ plaidSet("", e.message); }
}
const PULL_KINDS = [
  ["pending", "Pending, not posted yet", "var(--income)"],
  ["review", "Sent to Review", "var(--savings)"],
  ["dup", "Hidden as duplicates", "var(--gas)"],
  ["seen", "Already imported", "var(--muted)"],
  ["paid", "Card payments and PayPal reloads left out", "var(--muted)"],
  ["outside", "Outside this paycheck", "var(--muted)"],
  ["off", "From accounts set to “Don’t pull”", "var(--muted)"]
];
function pullSheet(){
  const L = PL.last; if (!L) return;
  const rows = L.rows.map((r, i) => ({...r, i}));
  const nReview = rows.filter(r => r.outcome === "review").length;
  const summary = PULL_KINDS.map(([k, label]) => { const n = rows.filter(r => r.outcome === k).length; return n ? `<span class="chip">${n} ${esc(label.toLowerCase())}</span>` : ""; }).join(" ");
  const groups = PULL_KINDS.map(([k, label, col]) => {
    const g = rows.filter(r => r.outcome === k).sort((a,b) => b.date.localeCompare(a.date)); if (!g.length) return "";
    return `<h3 style="margin:18px 0 6px;display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:5px;background:${col};display:inline-block"></span>${esc(label)} (${g.length})</h3>
      <div class="list">${g.map(r => `<div class="tx" style="cursor:default;align-items:flex-start"><span class="mid"><span class="d" style="display:block;white-space:normal">${esc(r.desc)}</span>
        <span class="c">${esc(short(r.date))} • ${esc(r.acct || SOURCES[r.src] || r.src)}${r.note && k !== "pending" ? `<br>${esc(r.note)}` : (k === "pending" && !pendingAuto(r) ? `<br>Not posted yet, so it isn’t counted. It shows up on its own once the bank posts it, or you can send it now.` : "")}</span>
        ${["seen","paid","outside"].includes(k) ? `<button class="btn ghost sm" style="margin-top:8px" data-act="pull-force" data-i="${r.i}">Send to Review anyway</button>` : ""}${k === "pending" ? (pendingAuto(r) ? `<br><span class="muted">A card payment or reload. Payday leaves these out once they post, so there’s nothing to do.</span>` : `<br>Amounts can change when it posts (gas, restaurants with tips), so only do this if you’re sure of the amount.<br><button class="btn ghost sm" style="margin-top:8px" data-act="pull-force" data-i="${r.i}">Send to Review now</button>`) : ""}</span>
        <span class="a num ${r.flow > 0 ? "inc" : ""}">${r.flow > 0 ? "+" + money(r.flow) : money(-r.flow)}</span></div>`).join("")}</div>`;
  }).join("");
  openSheet(`<h2>What the pull found</h2>
    <p class="muted" style="margin:-6px 0 10px">${esc(short(L.start))} to ${esc(short(L.end))}: ${rows.length} item${rows.length===1?"":"s"} from the bank.</p>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${summary}</div>
    ${L.notes && L.notes.length ? `<div class="notice">${esc(L.notes.join(". "))}.</div>` : ""}
    ${groups}
    <div class="row" style="justify-content:flex-end;margin-top:16px;position:sticky;bottom:0;background:var(--bg);padding-top:10px"><button class="btn ghost" data-act="close">Close</button>${nReview ? `<button class="btn" data-act="pull-review">Go to Review (${nReview})</button>` : ""}</div>`);
}
function pendingAuto(r){ const it = {src: r.src, desc: r.desc, orig: r.desc, flow: r.flow}; return isCardPayment(it) || isOwnReload(it); }
// Charges from your last pull that are still pending at the bank and fall in this paycheck (card payments and reloads don't count as spending).
function pendingForPaycheck(p){
  const L = PL.last; if (!L || !L.rows || Date.now() - (L.at || 0) > 4 * 864e5) return [];
  const end = periodEnd(p);
  return L.rows.filter(r => r.outcome === "pending" && r.flow < 0 && r.date >= p && r.date <= end && !pendingAuto(r));
}
function pullForce(i){
  const row = PL.last && PL.last.rows[i]; if (!row) return;
  const early = row.outcome === "pending";
  const it = {id: uid(), fp: hash("forced|" + uid()), src: row.src, date: row.date, desc: row.desc, orig: row.desc, flow: row.flow, status: "pending"};
  if (early) it.early = true;
  it.fund = suggest(it);
  const nm = (S.rules.names || {})[norm(row.desc)]; if (nm) it.desc = nm;
  S.inbox.items.push(it); saveInbox();
  row.outcome = "review"; row.note = early ? "You sent this to Review while it was still pending." : "You sent this to Review.";
  lsSet("payday-lastpull", JSON.stringify(PL.last));
  renderTabs(); pullSheet(); toast("Sent to Review.");
}
function balLine(a, it){
  const m = v => typeof v === "number" ? money(v) : "unknown";
  if (typeof a.current !== "number" && typeof a.available !== "number") return `<span class="muted" style="display:block;font-size:12px">No balance from the bank yet</span>`;
  const owed = a.type === "credit" || a.type === "loan";
  const nums = owed ? `Owed ${m(a.current)}${typeof a.limit === "number" ? " of " + money(a.limit) + " limit" : ""}` : `Current ${m(a.current)}${typeof a.available === "number" ? " • Available " + m(a.available) : ""}`;
  const c = ((typeof plan === "function" && plan().balances) || {})[a.id], live = (c && c.live) || it.live === true;
  return `<span class="muted" style="display:block;font-size:12px">${nums} • ${live ? "checked live" + (c && c.ts ? " " + balTime(c.ts) : "") : "stored by Plaid, may be hours old"}</span>`;
}
function viewAccounts(){
  const url = plaidUrl(), signed = !!FB.user, ready = url && signed, items = PL.items || [];
  const per = periodList(), latest = per.length ? per[per.length - 1] : null, cur = per.length ? plaidPick() : null;
  const range = cur ? `${short(cur)} to ${short(minIso(periodEnd(cur), todayIso()))}` : "";
  const pickOpts = per.slice().reverse().map(p => `<option value="${p}" ${p===cur?"selected":""}>${short(p)} to ${short(minIso(periodEnd(p), todayIso()))}${p===latest?" (current)":""}</option>`).join("");
  const srcOpts = sel => Object.entries(SOURCES).filter(([k]) => !["manual","sheet"].includes(k)).map(([k,l]) => `<option value="${k}" ${sel===k?"selected":""}>${l}</option>`).join("") + `<option value="off" ${sel==="off"?"selected":""}>Don’t pull this one</option>`;
  const busy = PL.busy ? `<div class="notice" style="margin-bottom:12px">${esc(PL.busy)}</div>` : "";
  const err = PL.err ? `<div class="notice" style="margin-bottom:12px;color:var(--neg)">${esc(PL.err)}</div>` : "";
  const list = items.map(it => `<div style="border-top:1px solid var(--line);padding:12px 0">
      <div class="row" style="justify-content:space-between"><b>${esc(it.institution)}</b>
        <span>${it.error ? `<button class="btn sm" data-act="plaid-relogin" data-id="${esc(it.itemId)}">Log in again</button> ` : ""}<button class="btn ghost sm" data-act="plaid-remove" data-id="${esc(it.itemId)}">Remove</button></span></div>
      ${it.error ? `<div class="small" style="color:var(--neg);margin-top:4px">${esc(it.error.code === "ITEM_LOGIN_REQUIRED" ? "The bank needs you to sign in again." : it.error.message)}</div>` : ""}
      ${it.accounts.map(a => `<div class="row" style="justify-content:space-between;margin-top:8px"><span class="small">${esc(a.name)}${a.mask ? " ••" + esc(a.mask) : ""}${balLine(a, it)}</span>
        <select class="input" style="width:auto;min-height:38px;padding:6px 10px" data-act="plaid-map" data-id="${esc(a.id)}" aria-label="Where ${esc(a.name)} goes">${srcOpts(plaidSrc(it.institution, a))}</select></div>`).join("")}
    </div>`).join("");
  return `<div class="topbar"><h1>Accounts</h1></div>
  <p class="muted" style="margin:0 0 12px">Connect PayPal and Chase once, then pull everything for this paycheck with one tap. Charges land in Review like any import.</p>
  ${busy}${err}
  ${ready && items.length ? `<div class="panel">
    <label class="field" style="margin-bottom:12px"><span>Which paycheck</span><select class="input" data-act="plaid-period" aria-label="Which paycheck to pull">${pickOpts}</select></label>
    <button class="btn yellow" data-act="plaid-pull" ${PL.busy?"disabled":""} style="width:100%">${cur === latest ? "Pull this paycheck" : "Pull the " + esc(short(cur)) + " paycheck"} (${esc(range)})</button>
    ${PL.last ? `<button class="btn ghost sm" data-act="pull-results" style="margin-top:10px">See what the last pull found (${esc(short(PL.last.start))} to ${esc(short(PL.last.end))})</button>` : ""}
    <p class="small muted" style="margin:10px 0 0">Gets every connected account at once. Pending charges are skipped until they post. Anything already imported or confirmed is skipped automatically, so pulling an older paycheck won’t double anything up.${cur !== latest ? " Banks usually share about 90 days of history from when you connected, so very old paychecks may come back empty." : ""}</p></div>` : ""}
  <div class="panel"><h2 style="margin-bottom:6px">Connected accounts</h2>
    ${!url ? `<p class="muted" style="margin:0 0 10px">One-time setup needed: follow SETUP-PLAID.txt (it’s in your update zip), then paste your server link below.</p>` : ""}
    ${url && !signed ? `<div class="notice" style="margin-bottom:10px">Sign in with Google in Settings first. That’s how your private server knows it’s you.</div>` : ""}
    ${list || (ready && items.length === 0 && !PL.busy ? `<p class="muted" style="margin:0 0 10px">Nothing connected yet.</p>` : "")}
    ${ready ? `<div class="row" style="margin-top:12px"><button class="btn" data-act="plaid-connect" ${PL.busy?"disabled":""}>Connect a bank</button><button class="btn ghost" data-act="plaid-refresh" ${PL.busy?"disabled":""}>Refresh list</button></div>${PL.balNote ? `<div class="small" style="margin-top:8px">${esc(PL.balNote)}</div>` : ""}<p class="small muted" style="margin:8px 0 0">Refresh list asks each bank for a live balance. Without it, Payday shows the balance Plaid last stored, which can be hours old.</p><p class="small muted" style="margin:8px 0 0"><b>Current</b> is only what has posted. <b>Available</b> also counts pending deposits and charges, which is usually what you actually have. Payday counts Available for bank accounts.</p>` : ""}
    <p class="small muted" style="margin:12px 0 0">Tip: connect from Chrome, not the installed app icon. Chase sends you to its own sign-in and back, and that round trip is more reliable in the browser.</p>
  </div>
  ${autoPanel()}
  <div class="panel"><h2 style="margin-bottom:6px">Your server link</h2>
    <label class="field"><span>Link from your Google Cloud function</span><input class="input" id="plaid-url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="https://…run.app" value="${esc(url)}"></label>
  </div>
  <p class="small muted">The PayPal Mastercard may not connect (it’s issued by Synchrony and often isn’t supported). If it doesn’t, keep importing it from a CSV or PDF on the Import tab. PDF statements are supported there too.</p>`;
}

/* ---------- sheets ---------- */
function openSheet(html){
  $("#sheetRoot").innerHTML = `<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true"><button class="sheet-x" data-act="close" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="grab"></div>${html}</div></div>`;
  const f = $("#sheetRoot").querySelector("input:not([type=hidden])"); if (f) setTimeout(() => f.focus(), 60);
}
function closeSheet(){ $("#sheetRoot").innerHTML = ""; if (S.deferRender){ S.deferRender = false; render(); } }
function fundPicker(cur, opts){ return `<div class="seg" id="fundPick">${opts.map(f => `<button type="button" data-pickf="${f}" aria-pressed="${cur===f}"><span class="sw" style="background:${FUNDS[f].color}"></span>${FUNDS[f].label}</button>`).join("")}</div>`; }
function txSheet(t){
  const isNew = !t;
  if (t && t.rcpt) setTimeout(() => loadReceipt(t.id), 30);
  t = t || {id:"", date: todayIso(), desc:"", amount:"", fund:"personal"};
  openSheet(`<h2>${isNew?"Add a transaction":"Edit transaction"}</h2>${isNew ? `<p style="margin:-6px 0 10px"><button class="btn ghost sm" data-act="paste-open">📋 Paste a bank text</button></p><div id="pasteBox" hidden style="margin-bottom:12px"><textarea class="input" id="pasteIn" style="min-height:70px;font-family:var(--body);font-size:14px" placeholder="Paste the text or email your bank sent, like: You made a $12.50 purchase at WAWA on 11/08"></textarea><div class="small muted" id="pasteMsg" style="margin-top:4px"></div></div>` : `<p style="margin:-6px 0 10px"><button class="btn ghost sm" data-act="tx-regret" data-id="${esc(t.id)}">${(t.tags || []).includes("not-worth-it") ? "👎 Marked not worth it (undo)" : "👎 Not worth it"}</button></p>`}
    <label class="field"><input class="input bigamt num" id="t-amt" inputmode="decimal" placeholder="$0.00" value="${t.amount===""?"":r2(t.amount)}" aria-label="Amount"><small style="text-align:center">Use a minus sign for a refund, like −24.64</small></label>
    ${isNew ? "" : `<p style="margin:-6px 0 12px"><button class="btn ghost sm" data-act="tx-split" data-id="${esc(t.id)}" style="margin-right:6px">Split with someone</button><button class="btn ghost sm" data-act="merchant" data-q="${esc(t.desc)}" data-o="${esc(t.orig || "")}">See every charge from “${esc(t.desc)}”</button></p>${(() => { const n = (S.settings.merchantNotes || {})[merchantOf(t)]; return n ? `<div class="note" style="margin:-4px 0 12px">📝 ${esc(merchantOf(t))}: ${esc(n)}</div>` : ""; })()}`}
    <label class="field"><span>What was it?</span><input class="input" id="t-desc" value="${esc(t.desc)}" placeholder="Where it was charged" ${isNew ? `list="merchant-list" data-new="1" autocomplete="off"` : ""}>${isNew ? `<datalist id="merchant-list">${merchantIndex().slice(0, 200).map(e => `<option value="${esc(e.desc)}">`).join("")}</datalist><small id="t-fillnote"></small>` : ""}</label>
    <label class="field"><span>Details</span><input class="input" id="t-details" value="${esc(t.details||"")}" placeholder="What it was for, who it was with…"></label>
    <label class="field"><span>Category</span>${catSelect("t-cat", t.cat || "")}</label>
    <label class="field"><span>Tags</span>${tagInput("t-tags", t.tags)}</label>
    ${isNew ? "" : `<div class="field"><span>Receipt photo</span>${t.rcpt ? `<div id="rcpt-box" class="small muted" style="margin:4px 0 8px"><span class="spinner"></span> Loading…</div>` : ""}<div class="row"><label class="btn ghost sm" style="display:inline-flex;align-items:center;cursor:pointer">${t.rcpt ? "Replace photo" : "📷 Add a receipt photo"}<input type="file" id="rcptIn" data-id="${esc(t.id)}" accept="image/*" style="position:absolute;width:1px;height:1px;opacity:0"></label>${t.rcpt ? `<button class="btn ghost sm" data-act="rcpt-del" data-id="${esc(t.id)}">Remove photo</button>` : ""}</div></div>`}
    <div class="field"><label class="row" style="gap:10px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" id="t-oneoff" style="width:22px;height:22px" ${t.oneoff ? "checked" : ""}><span><b>One-off</b><br><span class="small muted">Still counts toward your money, but is left out of averages, insights and Category over time.</span></span></label></div>
    ${isNew ? "" : `<div class="field"><label class="row" style="gap:10px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" id="t-star" style="width:22px;height:22px" ${t.star ? "checked" : ""}><span><b>☆ Star to follow up</b></span></label><input class="input" id="t-starnote" value="${esc((t.star && t.star.note) || "")}" placeholder="Why? e.g. warranty, ask dad, dispute" style="margin-top:6px"></div>`}
    <label class="field"><span>Date</span><input class="input" type="date" id="t-date" value="${t.date}"></label>
    <div class="field"><span>Which fund</span>${fundPicker(t.fund, ["personal","gas","debt","income","savings"])}</div>
    <div class="row" style="justify-content:space-between;margin-top:6px">
      ${isNew?'<span></span>':`<button class="btn danger" data-act="del-tx" data-id="${esc(t.id)}">Delete</button>`}
      <div class="row"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="save-tx" data-id="${esc(t.id)}">${isNew?"Add":"Save"}</button></div>
    </div>`);
}
function periodSheet(edit){
  const list = periodList(), last = list[list.length-1];
  const p = edit ? list[S.pIdx] : null;
  const date = edit ? p : (last ? addDays(cycleDate(last), 14) : todayIso());
  const amt = edit ? S.periods[p].amount : (last ? S.periods[last].amount : "");
  openSheet(`<h2>${edit?"Edit paycheck":"New paycheck"}</h2>
    <label class="field"><span>Take-home amount on the paystub</span><input class="input bigamt num" id="p-amt" inputmode="decimal" value="${amt}" placeholder="$0.00"></label>
    <label class="field"><span>Paystub date</span><input class="input" type="date" id="p-date" value="${date}" ${edit?"disabled":""}></label>
    <label class="field"><span>Notes</span><textarea class="input" id="p-note" placeholder="e.g. covered dad’s half of T-Mobile, car repair" style="min-height:70px;font-family:var(--body);font-size:15px">${esc(edit ? (S.periods[p].note || "") : "")}</textarea></label>
    ${edit ? (() => { const c = calc(p); return `<label class="field"><span>${c.carry < 0 ? "Leftover rolled in from last paycheck" : "Overspending carried in from last paycheck"}</span><input class="input num" id="p-carry" inputmode="decimal" value="${Math.abs(c.carry)}" placeholder="0.00" data-sign="${c.carry < 0 ? -1 : 1}"><small>${c.autoCarry ? "Worked out from last paycheck." : "Set by hand."} ${c.carry < 0 ? "Change it if you used some of that leftover another way." : "Lower it if you covered some of it another way."} Clear it to have it worked out automatically.</small></label>`; })() : ""}
    <div class="row" style="justify-content:space-between">
      ${edit && !(S.periods[p].txns||[]).length && list.length>1 ? `<button class="btn danger" data-act="del-period">Delete paycheck</button>` : "<span></span>"}
      <div class="row"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="save-period" data-edit="${edit?1:0}">${edit?"Save":"Start paycheck"}</button></div>
    </div>`);
}

function itemSheet(it){
  const orig = it.orig || it.desc, bank = it.bank !== undefined ? it.bank : it.flow;
  openSheet(`<h2>Edit before confirming</h2>
    <p style="margin:-6px 0 12px"><button class="btn ghost sm" data-act="merchant" data-q="${esc(it.desc)}" data-o="${esc(it.orig || "")}">See every charge from here</button></p>
    <label class="field"><span>Name</span><input class="input" id="i-desc" value="${esc(it.desc)}"></label>
    <label class="field"><span>Details</span><input class="input" id="i-details" value="${esc(it.details||"")}" placeholder="What it was for, who it was with…"></label>
    <label class="field"><span>Date</span><input class="input" type="date" id="i-date" value="${it.date}"></label>
    <label class="field"><span>Category</span>${catSelect("i-cat", it.cat || "")}</label>
    <label class="field"><span>Tags</span>${tagInput("i-tags", it.tags)}</label>
    <div class="field"><span>Money</span><div class="seg" id="i-dir"><button type="button" data-pickd="out" aria-pressed="${it.flow < 0}">Charge (money out)</button><button type="button" data-pickd="in" aria-pressed="${it.flow > 0}">Money in</button></div></div>
    <label class="field"><span>Amount that counts for you</span><input class="input num" id="i-amt" inputmode="decimal" value="${Math.abs(it.flow).toFixed(2)}"><small>The bank charged ${money(Math.abs(bank))}. Split a bill? Enter just your part.</small></label>
    <div class="row" style="margin:-6px 0 14px"><button type="button" class="btn ghost sm" data-share="0.5">Half: ${money(Math.abs(bank)/2)}</button><button type="button" class="btn ghost sm" data-share="1">All: ${money(Math.abs(bank))}</button></div>
    <label class="row small" style="gap:10px;margin:0 0 10px;flex-wrap:nowrap"><input type="checkbox" id="i-split" style="width:20px;height:20px;flex:none" ${(S.rules.split||{})[norm(orig)]?"checked":""}><span>Always count the same share of “${esc(orig)}”</span></label>
    <label class="row small" style="gap:10px;margin:0 0 10px;flex-wrap:nowrap"><input type="checkbox" id="i-dirrule" style="width:20px;height:20px;flex:none" ${(S.rules.dir||{})[norm(orig)]?"checked":""}><span>Always treat “${esc(orig)}” as this direction (charge or money in)</span></label>
    ${(() => { const n = S.inbox.items.filter(x => x.status === "pending" && x.id !== it.id && norm(x.orig || x.desc) === norm(orig)).length; return n ? `<label class="row small" style="gap:10px;margin:0 0 10px;flex-wrap:nowrap"><input type="checkbox" id="i-renameall" style="width:20px;height:20px;flex:none" checked><span>Also rename the <b>${n}</b> other waiting charge${n===1?"":"s"} from “${esc(orig)}”</span></label>` : ""; })()}
    <label class="row small" style="gap:10px;margin:-2px 0 16px;flex-wrap:nowrap"><input type="checkbox" id="i-always" style="width:20px;height:20px;flex:none" ${(S.rules.names||{})[norm(orig)]?"checked":""}><span>Always rename “${esc(orig)}” to this name <span class="muted">(${(() => { const n = ruleReach(norm(orig)); return n === 1 ? "just this charge so far" : `affects ${n} charges you already have`; })()})</span></span></label>
    <p class="small muted" style="margin:-6px 0 14px">Bank shows: ${esc(orig)}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="save-item" data-id="${esc(it.id)}">Save</button></div>`);
}
// Keep a small log of the moves you confirmed with "I moved", for LifeBud (see lbMoves in lblink.js). The id is the charge's own id.
function logSavingsMove(t){
  S.settings.savingsMoves = [...(S.settings.savingsMoves || []), {id: t.id, amount: r2(+t.amount), at: Date.now()}].slice(-50);
  if (typeof lbSchedule === "function") lbSchedule();
}
function movedSheet(){
  const per = periodList(), L = savingsLedger(per[per.length-1]);
  openSheet(`<h2>Moved to savings</h2>
    <label class="field"><span>How much did you move?</span><input class="input bigamt num" id="m-amt" inputmode="decimal" value="${L && L.left > 0 ? L.left.toFixed(2) : ""}" placeholder="$0.00"></label>
    <label class="field"><span>Date</span><input class="input" type="date" id="m-date" value="${todayIso()}"></label>
    <label class="field"><span>Details</span><input class="input" id="m-note" placeholder="e.g. PayPal to savings PayPal"></label>
    <p class="small muted" style="margin:-4px 0 14px">If the transfer also comes in from a bank pull, pick <b>Moved to savings</b> on it in Review instead, so it isn’t counted twice. Payday learns it and pre-picks it next time.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="save-moved-ok">Save</button></div>`);
}
function fundSheet(f){
  const list = periodList(), p = list[S.pIdx === null || S.pIdx >= list.length ? list.length - 1 : S.pIdx]; if (!p) return;
  const c = calc(p), names = {personal:"Personal", gas:"Gas", debt:"Debt", income:"Extra income", savings:"Moved to savings"};
  const tx = (S.periods[p].txns || []).filter(t => t.fund === f).sort((a,b) => b.date.localeCompare(a.date) || 0);
  const total = r2(tx.reduce((a,t) => a + (+t.amount || 0), 0));
  const pending = S.inbox.items.filter(i => i.status === "pending" && i.fund === f && periodFor(i.date) === p).length;
  const head = {
    personal: `${money(c.personalSpent)} spent of ${money(r2(c.personalBudget + c.rolledIn))}${c.owedIn ? `, plus ${money(c.owedIn)} carried over` : ""}.`,
    gas: `${money(c.gasSpent)} of ${money(c.gasBudget)}.`,
    debt: `${money(c.debtSpent)} paid. Up to ${money(c.debtBudget)} if needed.`,
    income: `${money(c.extra)} this paycheck. ${Math.round(S.settings.extraSavingsPct*100)}% of it goes to savings.`,
    savings: `${money(c.savingsMoved)} moved this paycheck.`
  }[f];
  openSheet(`<h2>${esc(names[f])}</h2>
    <p class="muted" style="margin:-6px 0 4px">${esc(short(p))} to ${esc(short(periodEnd(p)))} paycheck. ${esc(head)}</p>
    ${pending ? `<p class="small" style="margin:0 0 8px">${pending} more ${pending===1?"is":"are"} waiting in Review. <button class="btn ghost sm" data-act="fund-review" style="min-height:30px;padding:3px 10px">Go to Review</button></p>` : ""}
    ${tx.length ? `<div class="list" style="margin-top:8px">${tx.map(txRow).join("")}</div>
      <div class="row" style="justify-content:space-between;margin-top:10px;font-weight:700"><span>${tx.length} item${tx.length===1?"":"s"}</span><span class="num">${f === "income" ? "+" : ""}${money(total)}</span></div>`
      : `<div class="list" style="margin-top:8px"><div class="empty">Nothing in ${esc(names[f])} for this paycheck yet.</div></div>`}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="close">Close</button></div>`);
}
/* ---------- your categories ---------- */
function catSelect(id, val){
  return `<select class="input" id="${id}"><option value="">Automatic${val ? "" : " (Payday picks)"}</option>${allCategories().map(c => `<option value="${esc(c)}" ${c === val ? "selected" : ""}>${esc(catName(c))}</option>`).join("")}</select>`;
}
function viewCats(){
  const custom = S.settings.cats || [];
  const used = {}; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { const c = rawCategory(t); used[c] = (used[c] || 0) + 1; }));
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Your categories</h1></div>
  <p class="muted" style="margin:0 0 12px">Categories group your spending in Trends, search and Year in review. Payday guesses them from the charge’s name. You can also set one on any charge when you edit it.</p>
  <h3 style="margin:16px 0 4px">Your own</h3>
  <p class="small muted" style="margin:0 0 8px">Charges whose name, bank name or details contain one of the words go in that category. Your own categories win over the built-in ones.</p>
  ${custom.length ? `<div class="list" style="padding:0">${custom.map((c, i) => `<div style="padding:12px 14px;border-top:1px solid var(--line)">
      <div class="row" style="flex-wrap:nowrap"><input class="input" data-cat-i="${i}" data-cat-f="name" value="${esc(c.name)}" aria-label="Category name" style="min-height:40px"><button class="iconbtn" data-act="cat-del" data-i="${i}" aria-label="Delete category" style="width:36px;height:36px;flex:none">✕</button></div>
      <input class="input" data-cat-i="${i}" data-cat-f="words" value="${esc((c.words || []).join(", "))}" placeholder="Words, separated by commas, like: autozone, advance auto" style="margin-top:8px;min-height:40px" aria-label="Matching words">
      <div class="small muted" style="margin-top:4px">${used[c.name] || 0} charge${used[c.name] === 1 ? "" : "s"}</div></div>`).join("")}</div>` : `<p class="small muted">None yet.</p>`}
  <div class="row" style="margin-top:8px"><button class="btn sm" data-act="cat-add">Add a category</button></div>
  ${iconsPanel()}
  <h3 style="margin:22px 0 4px">Built in</h3>
  <p class="small muted" style="margin:0 0 8px">Rename any of these. Charges keep their category, it just shows your name.</p>
  <div class="list" style="padding:0">${CATS.map(c => c[0]).filter(n => n !== "Gas").concat(["Other"]).map(k => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:8px 14px;border-top:1px solid var(--line)"><span class="small muted" style="min-width:90px">${esc(k)}</span><input class="input" data-catren="${esc(k)}" value="${esc(catName(k))}" style="max-width:220px;min-height:38px" aria-label="Name for ${esc(k)}"><span class="small muted" style="width:70px;text-align:right">${used[k] || 0}</span></div>`).join("")}</div>`;
}
function saveCats(){ store.save("settings", S.settings); }
function renameCategoryEverywhere(oldName, newName){
  const touched = new Set();
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.cat === oldName){ t.cat = newName; touched.add(p); } }));
  S.inbox.items.forEach(i => { if (i.cat === oldName) i.cat = newName; });
  touched.forEach(p => savePeriod(p)); saveInbox();
}
/* ---------- rules: everything Payday was told to "always" do ---------- */
function ruleCount(){ const r = S.rules; return Object.keys(r.map || {}).length + Object.keys(r.names || {}).length + Object.keys(r.split || {}).length + Object.keys(r.dir || {}).length + Object.keys(r.save || {}).length + Object.keys(S.settings.formats || {}).length; }
function viewRules(){
  const r = S.rules, sel = (t, k, val, opts) => `<select class="input" data-rule-t="${t}" data-rule-k="${esc(k)}" style="width:auto;min-height:38px;padding:6px 10px">${opts.map(([v,l]) => `<option value="${v}" ${v===val?"selected":""}>${l}</option>`).join("")}</select>`;
  const del = (t, k) => `<button class="iconbtn" data-act="rule-del" data-t="${t}" data-k="${esc(k)}" aria-label="Delete this rule" style="width:36px;height:36px;flex:none">✕</button>`;
  const row = (label, control, t, k) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:10px 14px;border-top:1px solid var(--line)"><span style="min-width:0;overflow-wrap:anywhere">“${esc(label)}”${t !== "formats" ? `<span class="small muted" style="display:block">${(() => { const n = ruleReach(k); return n ? `${n} charge${n === 1 ? "" : "s"}` : "No charges yet"; })()}</span>` : ""}</span><span class="row" style="flex-wrap:nowrap;gap:8px">${control}${del(t, k)}</span></div>`;
  const section = (title, help, rows) => `<h3 style="margin:22px 0 4px">${title} <span class="muted small">(${rows.length})</span></h3><p class="small muted" style="margin:0 0 8px">${help}</p>${rows.length ? `<div class="list" style="padding:0">${rows.join("")}</div>` : `<p class="small muted">None yet.</p>`}`;
  const fundOpts = [["personal","Personal"],["gas","Gas"],["debt","Debt"],["income","Extra income"],["skip","Skip"]];
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Your rules</h1></div>
  <p class="muted" style="margin:0">Everything Payday does automatically because you told it to, or learned from what you picked. Changes apply to future imports and pulls.</p>
  ${section("Renames", "Charges with this bank name get your name instead.", Object.entries(r.names || {}).map(([k, v]) => row(k, `<input class="input" data-rule-t="names" data-rule-k="${esc(k)}" value="${esc(v)}" style="width:min(220px,40vw);min-height:38px">`, "names", k)))}
  ${section("Bill splits", "Only your share of these counts.", Object.entries(r.split || {}).map(([k, v]) => row(k, `<span class="row" style="gap:4px;flex-wrap:nowrap"><input class="input num" data-rule-t="split" data-rule-k="${esc(k)}" value="${Math.round(v*10000)/100}" inputmode="decimal" style="width:80px;min-height:38px">%</span>`, "split", k)))}
  ${section("Direction fixes", "Always treated as a charge or as money in, whatever the bank says.", Object.entries(r.dir || {}).map(([k, v]) => row(k, sel("dir", k, v, [["out","Charge"],["in","Money in"]]), "dir", k)))}
  ${section("Savings transfers", "Pre-set to Moved to savings. Payments to your PayPal name are always included.", Object.keys(r.save || {}).map(k => row(k, "", "save", k)))}
  ${section("Learned categories", "What gets pre-selected in Review, learned from what you confirmed.", Object.entries(r.map || {}).sort((a,b) => a[0].localeCompare(b[0])).map(([k, v]) => row(k, sel("map", k, v, fundOpts), "map", k)))}
  ${section("Statement file types", "Files with this layout are labeled as this account.", Object.entries(S.settings.formats || {}).map(([k, v]) => row("File layout " + k, sel("formats", k, v, Object.entries(SOURCES).filter(([x]) => !["manual","sheet"].includes(x))), "formats", k)))}`;
}
function ruleSet(t, k, v){
  if (t === "formats"){ S.settings.formats = S.settings.formats || {}; if (v === null) delete S.settings.formats[k]; else S.settings.formats[k] = v; store.save("settings", S.settings); return; }
  S.rules[t] = S.rules[t] || {};
  if (v === null) delete S.rules[t][k]; else S.rules[t][k] = v;
  store.save("rules", S.rules);
}
/* ---------- year in review ---------- */
function yearStats(y){
  const ps = periodList().filter(p => p.startsWith(y));
  let earned = 0, extra = 0, spent = 0, saved = 0, owed = 0, over = 0, biggest = null;
  const cats = {}, places = {}, months = {};
  for (const p of ps){
    const c = calc(p); earned += c.pay; extra += c.extra; owed += c.savings; if (c.personalLeft < 0) over++;
    for (const t of (S.periods[p].txns || [])){
      const a = +t.amount || 0;
      if (t.fund === "savings"){ saved += a; continue; }
      if (t.fund === "income") continue;
      spent += a;
      const k = category(t); cats[k] = (cats[k] || 0) + a;
      const m = merchantOf(t); places[m] = places[m] || {name: m, amt: 0, n: 0}; places[m].amt += a; places[m].n++;
      const mo = t.date.slice(0, 7); months[mo] = (months[mo] || 0) + a;
      if (!biggest || a > biggest.amount) biggest = t;
    }
  }
  return {ps, earned: r2(earned), extra: r2(extra), spent: r2(spent), saved: r2(saved), owed: r2(owed), over, biggest,
    cats: Object.entries(cats).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]), places: Object.values(places).sort((a,b) => b.amt - a.amt).slice(0, 10), months};
}
function viewYear(){
  const years = [...new Set(periodList().map(p => p.slice(0, 4)))].sort().reverse();
  const y = S.year && years.includes(S.year) ? S.year : years[0];
  if (!y) return `<div class="topbar"><h1>Year in review</h1></div><p class="muted">No paychecks yet.</p>`;
  const Y = yearStats(y), cmax = Math.max(1, ...Y.cats.map(c => c[1]));
  const mos = Object.keys(Y.months).sort(), mmax = Math.max(1, ...Object.values(Y.months));
  const W = 640, H = 180, bw = (W - 20) / Math.max(1, mos.length);
  const gs = goalProgress();
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="trends" aria-label="Back to Trends">${ICONS.left}</button>Year in review</h1>
    <span class="row">${years.length > 1 ? `<select class="input" data-act="year-pick" style="width:auto;min-height:38px">${years.map(v => `<option ${v===y?"selected":""}>${v}</option>`).join("")}</select>` : ""}<button class="btn ghost sm" data-act="year-export" data-y="${y}">Export .xlsx</button></span></div>
  <p class="muted" style="margin:0">${Y.ps.length} paycheck${Y.ps.length===1?"":"s"} in ${y}.</p>
  <div class="stats"><div class="stat"><div class="v num">${money0(Y.earned + Y.extra)}</div><div class="k">Earned</div></div><div class="stat"><div class="v num" style="color:var(--pos)">${money0(Y.saved)}</div><div class="k">Moved to savings</div></div><div class="stat"><div class="v num">${money0(Y.spent)}</div><div class="k">Spent</div></div></div>
  <div class="panel"><div class="small muted">Paychecks ${money0(Y.earned)} + extra income ${money0(Y.extra)}. Savings owed for the year: ${money0(Y.owed)}${Y.saved ? `, moved ${money0(Y.saved)}` : ""}. Went over on Personal in ${Y.over} of ${Y.ps.length} paychecks.${Y.biggest ? ` Biggest single charge: ${esc(Y.biggest.desc)}, ${money(+Y.biggest.amount)} on ${esc(short(Y.biggest.date))}.` : ""}</div></div>
  <div class="panel"><h3 style="margin-bottom:8px">Spending by month</h3><div class="tablewrap"><svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Spending by month">${mos.map((m, i) => { const v = Y.months[m], h = (v / mmax) * (H - 40), x = 10 + i * bw + bw * .15; return `<rect x="${x}" y="${H - 22 - h}" width="${bw * .7}" height="${h}" rx="3" fill="var(--personal)"><title>${MON[+m.slice(5)-1]}: ${money(v)}</title></rect><text x="${x + bw*.35}" y="${H-6}" text-anchor="middle">${MON[+m.slice(5)-1]}</text><text x="${x + bw*.35}" y="${H - 26 - h}" text-anchor="middle">${money0(v)}</text>`; }).join("")}</svg></div></div>
  <div class="panel"><h3 style="margin-bottom:8px">By category</h3>${Y.cats.map(([k,v]) => `<div class="cat"><span>${esc(k)}</span><span class="b"><i style="width:${v/cmax*100}%"></i></span><span class="num">${money0(v)}</span></div>`).join("") || '<p class="muted">Nothing yet.</p>'}</div>
  <div class="panel"><h3 style="margin-bottom:8px">Top places</h3>${Y.places.map(pl => `<div class="cat" style="grid-template-columns:1fr auto auto"><button class="linkish" data-act="merchant" data-q="${esc(pl.name)}" data-o="">${esc(pl.name)}</button><span class="small muted">${pl.n}×</span><span class="num">${money(pl.amt)}</span></div>`).join("") || '<p class="muted">Nothing yet.</p>'}</div>
  ${gs.length ? `<div class="panel"><h3 style="margin-bottom:8px">Goals</h3>${gs.map(g => `<div class="cat" style="grid-template-columns:1fr auto"><span>${esc(g.name)}</span><span class="num">${money0(g.saved)} of ${money0(g.target)}</span></div>`).join("")}</div>` : ""}`;
}
async function exportYear(y){
  const Y = yearStats(y);
  const rows = [[{v: `PAYDAY ${y}`, bold: true, fill: "black"}], [],
    [{v: "Earned from paychecks", bold: true}, {v: Y.earned}], [{v: "Extra income", bold: true}, {v: Y.extra}], [{v: "Spent", bold: true}, {v: Y.spent}],
    [{v: "Moved to savings", bold: true, fill: "green"}, {v: Y.saved, fill: "green"}], [{v: "Savings owed", bold: true}, {v: Y.owed}], [{v: "Paychecks over on Personal", bold: true}, `${Y.over} of ${Y.ps.length}`], [],
    [{v: "BY CATEGORY", bold: true, fill: "yellow"}, {v: "Amount", bold: true, fill: "yellow"}], ...Y.cats.map(([k,v]) => [k, {v: r2(v)}]), [],
    [{v: "BY MONTH", bold: true, fill: "orange"}, {v: "Amount", bold: true, fill: "orange"}], ...Object.keys(Y.months).sort().map(m => [`${MON[+m.slice(5)-1]} ${y}`, {v: r2(Y.months[m])}]), [],
    [{v: "TOP PLACES", bold: true, fill: "blue"}, {v: "Amount", bold: true, fill: "blue"}, {v: "Charges", bold: true, fill: "blue"}], ...Y.places.map(pl => [pl.name, {v: r2(pl.amt)}, String(pl.n)])];
  try{ saveBlob(`Payday ${y} in review.xlsx`, await buildXlsx([{name: `Year ${y}`, rows, cols: [34, 16, 12]}])); toast("Saved to your Downloads."); }
  catch(e){ toast("Couldn’t build the file. Try again."); }
}

/* =====================================================================
   1. CLOSE OUT A PAYCHECK
   ===================================================================== */
const CLOSE_FROM = "2026-10-16";
function closeoutInfo(p){
  const end = periodEnd(p), c = calc(p), L = savingsLedger(p);
  const inReview = S.inbox.items.filter(i => i.status === "pending" && i.date >= p && i.date <= end).length;
  const amazonUnlabeled = (S.periods[p].txns || []).filter(t => t.fund !== "income" && +t.amount > 0 && AMAZON_RE.test((t.desc || "") + " " + (t.orig || "")) && !t.details && !(t.src === "sheet" && t.desc.replace(AMAZON_RE, "").replace(/[^a-z]/gi, "").length > 2)).length;
  const toMove = L ? Math.max(0, L.left) : 0;
  const months = [...new Set([p.slice(0, 7), end.slice(0, 7)])];
  const unmatched = reconDue(months);
  return {p, end, c, L, inReview, amazonUnlabeled, toMove, unmatched, pend: pendingForPaycheck(p)};
}
function dupSheet(){
  const dp = dupPaychecks(); if (!dp){ closeSheet(); return; }
  const [e, l] = dp, row = p => { const per = S.periods[p], n = (per.txns || []).length; return `<div class="row" style="justify-content:space-between;padding:10px 14px;border-top:1px solid var(--line)"><span><b>${esc(short(p))} paycheck</b><br><span class="small muted">${n} charge${n===1?"":"s"}</span></span><b class="num">${money(+per.amount || 0)}</b></div>`; };
  openSheet(`<h2>Combine these paychecks?</h2>
    <p class="muted" style="margin:-6px 0 12px">They start only ${dayGap(e, l)} day${dayGap(e, l)===1?"":"s"} apart. If you were paid early, it’s one paycheck entered twice, and both are being counted. Combining keeps one paycheck starting ${esc(short(e))} (the day the money arrived), moves all the charges into it, and keeps your usual payday on ${esc(short(l))} so every other week carries on from there.</p>
    <div class="list" style="padding:0">${row(e)}${row(l)}</div>
    <p style="margin:14px 0 8px"><b>Which amount is the real paycheck?</b></p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" data-act="dup-do" data-e="${e}" data-l="${l}" data-from="early">${money(+S.periods[e].amount || 0)} (${esc(short(e))})</button><button class="btn" data-act="dup-do" data-e="${e}" data-l="${l}" data-from="late">${money(+S.periods[l].amount || 0)} (${esc(short(l))})</button><button class="btn ghost" data-act="close">Not now</button></div>`);
}
function closeoutDue(){
  const list = periodList(), latest = list[list.length - 1], today = todayIso();
  return list.filter(p => p >= CLOSE_FROM && !S.periods[p].closed && (p !== latest || periodEnd(p) < today));
}
function closeoutSheet(p){
  const I = closeoutInfo(p), c = I.c, st = S.settings;
  const item = (ok, text, btn) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:10px 14px;border-top:1px solid var(--line)"><span style="display:flex;gap:10px;align-items:flex-start"><span style="font-size:18px;line-height:1">${ok ? "✅" : "⬜"}</span><span>${text}</span></span>${ok ? "" : btn}</div>`;
  const leftover = c.personalLeft;
  const nextSave = leftover > 0 && p >= (st.leftoverFrom || "9999") ? r2(leftover * (+st.leftoverSavePct || 0)) : 0;
  openSheet(`<h2>Close out the ${esc(short(p))} paycheck</h2>
    <p class="muted" style="margin:-6px 0 12px">${esc(short(p))} to ${esc(short(I.end))}. Finish the checklist, then close it. You can still edit it after.</p>
    <div class="list" style="padding:0">
      ${item(!I.inReview, I.inReview ? `<b>${I.inReview}</b> charge${I.inReview===1?"":"s"} from this paycheck still in Review` : "Nothing left in Review", `<button class="btn sm" data-act="co-review">Review</button>`)}
      ${item(!I.pend.length, I.pend.length ? `<b>${I.pend.length}</b> charge${I.pend.length===1?"":"s"} (${money(I.pend.reduce((a, r) => a - r.flow, 0))}) still pending at the bank, not counted yet. Closing now means adding ${I.pend.length===1?"it":"them"} later changes this paycheck’s leftover.` : "No pending charges from your last pull", `<button class="btn ghost sm" data-act="pull-results">See them</button>`)}
      ${I.L ? item(I.toMove < 0.005, I.toMove >= 0.005 ? `<b>${money(I.toMove)}</b> still to move to savings` : "Savings all moved", `<button class="btn sm" data-act="save-moved">I moved it</button>`) : ""}
      ${item(!I.amazonUnlabeled, I.amazonUnlabeled ? `<b>${I.amazonUnlabeled}</b> Amazon charge${I.amazonUnlabeled===1?"":"s"} without a label` : "Amazon charges labeled", `<button class="btn ghost sm" data-act="co-amazon" data-p="${p}">Label</button>`)}
      ${item(!I.unmatched.length, I.unmatched.length ? `Statement not matched yet: ${esc(I.unmatched.map(u => SOURCES[u.src] + " (" + monthName(u.month) + ")").join(", "))}` : "Statements matched", `<button class="btn ghost sm" data-act="recon-open" data-src="${esc((I.unmatched[0] || {}).src || "")}" data-m="${esc((I.unmatched[0] || {}).month || "")}">Match</button>`)}
    </div>
    ${(() => { const ins = insights(p); return ins.length ? `<h3 style="margin:16px 0 6px">Noticed this paycheck</h3><div class="list" style="padding:4px 0">${ins.map(x => `<div style="padding:6px 14px">💡 ${esc(x)}</div>`).join("")}</div>` : ""; })()}
    <h3 style="margin:16px 0 6px">Summary</h3>
    <div class="list" style="padding:0">
      <div class="row" style="justify-content:space-between;padding:8px 14px"><span>Personal spent</span><b class="num">${money(c.personalSpent)} of ${money(r2(c.personalBudget + c.rolledIn))}</b></div>
      <div class="row" style="justify-content:space-between;padding:8px 14px;border-top:1px solid var(--line)"><span>${leftover >= 0 ? "Left over" : "Overspent"}</span><b class="num" style="color:${leftover >= 0 ? "var(--pos)" : "var(--neg)"}">${money(Math.abs(leftover))}</b></div>
      ${leftover > 0 ? `<div class="small muted" style="padding:0 14px 8px">${nextSave ? `${money(nextSave)} goes to savings and ${money(r2(leftover - nextSave))} rolls into the next paycheck.` : `Nothing happens with it.`}</div>` : leftover < 0 ? `<div class="small muted" style="padding:0 14px 8px">The next paycheck starts ${money(-leftover)} behind.</div>` : ""}
      <div class="row" style="justify-content:space-between;padding:8px 14px;border-top:1px solid var(--line)"><span>Gas</span><b class="num">${money(c.gasSpent)} of ${money(c.gasBudget)}</b></div>
      ${I.L ? `<div class="row" style="justify-content:space-between;padding:8px 14px;border-top:1px solid var(--line)"><span>Savings moved</span><b class="num">${money(I.L.moved)} of ${money(r2(I.L.before + I.L.owed))}</b></div>` : ""}
    </div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="close">Not yet</button><button class="btn" data-act="co-close" data-p="${p}">${I.inReview || I.toMove >= 0.005 || I.amazonUnlabeled || I.unmatched.length || I.pend.length ? "Close anyway" : "Close paycheck"}</button></div>`);
}

/* =====================================================================
   2. MATCH A STATEMENT (+ monthly reminder)
   ===================================================================== */
const monthName = m => { const [y, mo] = m.split("-").map(Number); return `${MON[mo-1]} ${y}`; };
const RECON_SRCS = ["chase_bank", "chase_amazon", "paypal_mc", "paypal"];
function accountsUsedIn(month){
  const seen = new Set();
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.date.startsWith(month) && RECON_SRCS.includes(t.src)) seen.add(t.src); }));
  return [...seen];
}
function reconDue(months){
  const done = new Set((S.recon.matches || []).filter(m => m.ok).map(m => m.src + "|" + m.month));
  const out = []; for (const month of months) for (const src of accountsUsedIn(month)) if (!done.has(src + "|" + month)) out.push({src, month});
  return out;
}
function lastMonth(){ const d = toD(todayIso()); d.setDate(1); d.setMonth(d.getMonth() - 1); return iso(d).slice(0, 7); }
function reconReminder(){
  // From the 5th (statements are usually out by then), remind about last month's accounts until they're matched or snoozed.
  const m = lastMonth(); if (+todayIso().slice(8) < 5) return null;
  if ((S.settings.reconSnooze || "") === m) return null;
  const due = reconDue([m]); return due.length ? {month: m, due} : null;
}
function reconTotals(src, from, to){
  const rows = [];
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if ((src === "all" || t.src === src) && t.date >= from && t.date <= to && t.fund !== "income" && t.fund !== "savings") rows.push({...t, p, bankAmt: +(t.bank !== undefined ? t.bank : t.amount)}); }));
  const charges = r2(rows.filter(r => r.bankAmt > 0).reduce((a, r) => a + r.bankAmt, 0)), credits = r2(rows.filter(r => r.bankAmt < 0).reduce((a, r) => a - r.bankAmt, 0));
  const inRange = i => (src === "all" || i.src === src) && i.date >= from && i.date <= to;
  return {rows: rows.sort((a,b) => a.date.localeCompare(b.date)), charges, credits,
    review: S.inbox.items.filter(i => i.status === "pending" && inRange(i)), dups: S.inbox.items.filter(i => i.status === "dup" && inRange(i)), denied: (S.inbox.denied || []).filter(inRange)};
}
function reconSheet(src, month){
  src = src || "chase_amazon"; month = month || lastMonth();
  const from = month + "-01", d = toD(from); d.setMonth(d.getMonth() + 1); d.setDate(0); const to = iso(d);
  const prev = (S.recon.matches || []).find(m => m.src === src && m.month === month);
  openSheet(`<h2>Match a statement</h2>
    <p class="muted" style="margin:-6px 0 12px">A double check that nothing was missed or counted twice. Enter the total purchases from your statement and Payday compares it to what you confirmed.</p>
    <div class="grid2">
      <label class="field"><span>Account</span><select class="input" id="rc-src">${RECON_SRCS.map(k => `<option value="${k}" ${k===src?"selected":""}>${esc(SOURCES[k])}</option>`).join("")}<option value="all" ${src==="all"?"selected":""}>All accounts</option></select></label>
      <label class="field"><span>Month</span><input class="input" type="month" id="rc-month" value="${month}"></label>
      <label class="field"><span>From</span><input class="input" type="date" id="rc-from" value="${prev ? prev.from : from}"></label>
      <label class="field"><span>To</span><input class="input" type="date" id="rc-to" value="${prev ? prev.to : to}"></label>
    </div>
    <p class="small muted" style="margin:-6px 0 10px">Card statements usually don’t line up with the calendar month. Use the statement’s own dates if they’re different.</p>
    <label class="field"><span>Best: compare a statement file (CSV or PDF)</span><input type="file" id="rc-file" accept="*/*"><small>Payday reads it and checks every purchase against what you confirmed, so you can see exactly what’s missing.</small></label>
    <details style="margin:0 0 12px"><summary class="small" style="cursor:pointer;font-weight:700">Or paste the page text (PayPal activity, your card’s page, or statement text)</summary>
      <textarea class="input" id="rc-paste" placeholder="Open the page, select everything (Ctrl+A, or long-press and Select all), copy, and paste here" style="min-height:120px;margin-top:8px;font-family:var(--body);font-size:14px"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="recon-paste">Check pasted text</button></div></details>
    <label class="field"><span>Or type the statement’s total purchases / charges</span><input class="input num" id="rc-stmt" inputmode="decimal" placeholder="$0.00" value="${prev ? prev.stmt : ""}"><small>Not payments to the card or transfers. Those are left out of Payday on purpose.</small></label>
    <div id="rc-out"></div><div id="rc-detail"></div>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost" data-act="close">Close</button><button class="btn" data-act="recon-check">Compare</button></div>`);
}
function reconCheck(){
  const src = $("#rc-src").value, month = $("#rc-month").value, from = $("#rc-from").value, to = $("#rc-to").value, stmt = r2(Math.abs(parseAmt($("#rc-stmt").value)));
  if (!from || !to || isNaN(stmt)){ toast("Fill in the dates and the statement total."); return; }
  const R = reconTotals(src, from, to), diff = r2(stmt - R.charges), ok = Math.abs(diff) < 0.015;
  S.recon.matches = [{id: uid(), src, month, from, to, stmt, payday: R.charges, diff, ok, at: Date.now()}, ...(S.recon.matches || []).filter(m => !(m.src === src && m.month === month))].slice(0, 120);
  S.recon.kind = "recon"; store.save("recon", S.recon);
  const hint = [];
  if (R.review.length) hint.push(`${R.review.length} charge${R.review.length===1?" is":"s are"} still in Review (${money(R.review.reduce((a,i) => a + Math.max(0, -i.flow), 0))})`);
  if (R.dups.length) hint.push(`${R.dups.length} hidden as duplicate${R.dups.length===1?"":"s"} (${money(R.dups.reduce((a,i) => a + Math.max(0, -i.flow), 0))})`);
  if (R.denied.length) hint.push(`${R.denied.length} denied this paycheck`);
  const exact = diff > 0 ? [...R.review, ...R.dups, ...R.denied].filter(i => Math.abs(Math.abs(i.flow) - diff) < 0.015) : R.rows.filter(r => Math.abs(r.bankAmt + diff) < 0.015);
  $("#rc-out").innerHTML = `<div class="panel" style="margin:4px 0 12px;border-color:${ok ? "var(--savings)" : "var(--gas)"}">
    <div class="row" style="justify-content:space-between"><b>${ok ? "✅ It matches" : diff > 0 ? `Payday is ${money(diff)} short` : `Payday has ${money(-diff)} too much`}</b><span class="small muted num">Statement ${money(stmt)} • Payday ${money(R.charges)}${R.credits ? ` (credits ${money(R.credits)})` : ""}</span></div>
    ${ok ? "" : `<div class="small" style="margin-top:8px">${exact.length ? `<b>Probably this:</b> ${exact.map(x => `${esc(x.desc)} on ${esc(short(x.date))}`).join("; ")}.<br>` : ""}${hint.length ? `Not counted yet: ${esc(hint.join(", "))}.` : diff > 0 ? "Something on the statement may never have been pulled or imported. Compare the list below with your statement day by day." : "Something may be counted twice. Compare the list below with your statement."}</div>`}
    ${ok ? "" : `<details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:700">Payday’s ${R.rows.length} charges for these dates</summary><div class="list" style="margin-top:6px">${R.rows.map(r => `<div class="tx" style="cursor:default"><span class="mid"><span class="d" style="display:block">${esc(r.desc)}</span><span class="c">${esc(short(r.date))}${r.bank !== undefined ? ` • your share of ${money(r.bank)}` : ""}</span></span><span class="a num">${money(r.bankAmt)}</span></div>`).join("")}</div></details>`}
  </div>`;
  if (!ok){
    const W = reconWhere(from, to, src), inRev = S.inbox.items.filter(i => i.status === "pending" && i.date >= from && i.date <= to).length;
    const parts = [];
    if (src !== "all" && !R.rows.length) parts.push(`<b>Payday has no confirmed charges on ${esc(SOURCES[src] || src)} between ${esc(short(from))} and ${esc(short(to))}.</b>`);
    if (W.length) parts.push(`In these dates Payday does have charges on: ${W.map(w => `${esc(SOURCES[w.src] || "Unknown account")} (${w.n}, ${money(w.amt)})${RECON_SRCS.includes(w.src) ? ` <button class="btn ghost sm" data-act="recon-use" data-src="${esc(w.src)}">Check this one</button>` : ""}`).join("; ")}.${W.some(w => !RECON_SRCS.includes(w.src)) ? " Charges added by hand, from the old spreadsheet, or from an unrecognized file can’t be tied to one account. Choose “All accounts” to include them." : ""}`);
    if (inRev) parts.push(`${inRev} charge${inRev === 1 ? " is" : "s are"} still in Review for these dates. Only confirmed charges count here.`);
    if (!R.rows.length && !W.length && !inRev) parts.push("Nothing has been pulled or imported for these dates yet. Use Pull on the Accounts tab, or import the statement.");
    $("#rc-out").insertAdjacentHTML("beforeend", `<div class="small" style="margin:0 0 12px;line-height:1.55">${parts.join("<br>")}</div>`);
  }
  toast(ok ? "Matched." : "Saved. Check what’s different below.");
}
function reconWhere(from, to, skip){
  const m = {};
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => {
    if (t.date < from || t.date > to || t.fund === "income" || t.fund === "savings" || t.src === skip) return;
    const a = +(t.bank !== undefined ? t.bank : t.amount); if (!(a > 0)) return;
    const k = t.src || "unknown"; const e = m[k] = m[k] || {src: k, n: 0, amt: 0}; e.n++; e.amt = r2(e.amt + a);
  }));
  return Object.values(m).sort((a, b) => b.amt - a.amt);
}
async function readStatementFile(file){
  if (/\.csv$/i.test(file.name) || file.type === "text/csv"){
    const rows = parseCSV(await file.text()), peek = rows.slice(0, 4).map(r => r.join(" | ").slice(0, 140));
    let res; try{ res = readTabular(rows, "auto", file.name); }catch(e){ e.peek = peek; throw e; }
    return {items: res.items, src: res.src, peek};
  }
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf"){
    const lines = await pdfLines(file);
    if (!lines.join("").trim()) throw new Error("This PDF has no readable text (it may be a scan). Use the CSV download instead.");
    let items = []; const peek = lines.slice(0, 8).map(l => l.slice(0, 140));
    if (sampleFn){
      const chunks = []; let cur = "";
      lines.forEach(l => { if (cur.length + l.length > 14000){ chunks.push(cur); cur = ""; } cur += l + "\n"; });
      if (cur) chunks.push(cur);
      for (const c of chunks) items = items.concat(cleanAI(await sampleFn.json(AI_PROMPT("bank or credit card", "Statement text:\n" + c), {modelTier: "default"})));
    } else items = regexFromLines(lines);
    const head = file.name + " " + lines.slice(0, 60).join(" ");
    const src = /paypal|synchrony/i.test(head) ? (/mastercard|synchrony|cashback/i.test(head) ? "paypal_mc" : "paypal") : /amazon/i.test(head) ? "chase_amazon" : "auto";
    return {items, src, peek};
  }
  throw new Error("Use a CSV or PDF file.");
}
async function reconFile(file){
  const box = $("#rc-detail"); box.innerHTML = `<div class="notice" style="margin-bottom:10px">Reading ${esc(file.name)}…</div>`;
  try{ reconRun(await readStatementFile(file), file.name); }
  catch(e){ reconFail(e); }
}
function reconFail(e){
  const box = $("#rc-detail"); if (!box) return;
  box.innerHTML = `<div class="notice" style="margin-bottom:10px;color:var(--neg)">${esc((e && e.message) || "Couldn’t read that.")}</div>` +
    (e && e.peek && e.peek.length ? `<div class="panel" style="margin:0 0 12px"><div class="small muted">This is what Payday saw at the top. If it looks like a statement, send me a screenshot and I’ll teach it this layout.</div><pre style="white-space:pre-wrap;font-size:12px;margin:8px 0 0;overflow-x:auto">${esc(e.peek.join("\n"))}</pre></div>` : "");
}
function reconPaste(){
  const text = ($("#rc-paste") || {}).value || "", src = $("#rc-src").value;
  if (!text.trim()){ toast("Paste the page text first."); return; }
  const res = parseActivityText(text, {card: CARD_SRC.includes(src)});
  try{ reconRun({items: res.items, src: src === "all" ? "paypal" : src, peek: res.peek}, "pasted text"); }
  catch(e){ reconFail(e); }
}
function reconRun(res, label){
  const box = $("#rc-detail");
  try{
    const items = res.items.filter(i => i.date && i.flow && !isNaN(i.flow));
    if (!items.length){ const er = new Error("No transactions were found in that " + (label === "pasted text" ? "text" : "file") + ". If it’s a PDF, try the CSV download or paste the text."); er.peek = res.peek; throw er; }
    const sel = $("#rc-src"), src = RECON_SRCS.includes(res.src) ? res.src : sel.value;
    sel.value = src;
    const dates = items.map(i => i.date).sort(), from = dates[0], to = dates[dates.length - 1];
    const mc = {}; items.forEach(i => { const k = i.date.slice(0, 7); mc[k] = (mc[k] || 0) + 1; });
    $("#rc-from").value = from; $("#rc-to").value = to; $("#rc-month").value = Object.entries(mc).sort((a, b) => b[1] - a[1])[0][0];
    const skip = i => { const it = {src, desc: i.desc, orig: i.desc, flow: i.flow, date: i.date}; return isCardPayment(it) || isSavingsMove(it); };
    const stm = items.filter(i => i.flow < 0 && !skip(i)).map(i => ({date: i.date, desc: i.desc, amt: r2(-i.flow), flow: i.flow})).sort((a, b) => a.date.localeCompare(b.date));
    const total = r2(stm.reduce((a, x) => a + x.amt, 0));
    $("#rc-stmt").value = total.toFixed(2);
    reconCheck();
    const R = reconTotals(src, from, to), c = x => Math.round(x * 100), dd = (a, b) => Math.abs((toD(a) - toD(b)) / 864e5);
    const U = reconTotals("all", from, to).rows.filter(r => !RECON_SRCS.includes(r.src) && r.bankAmt > 0);
    const pd = [...R.rows.filter(r => r.bankAmt > 0).map(r => ({r, used: false, loose: false})), ...U.map(r => ({r, used: false, loose: true}))];
    const pools = [["review", R.review], ["dup", R.dups], ["denied", R.denied]].map(([k, arr]) => [k, arr.map(i => ({i, used: false}))]);
    const groups = {none: [], review: [], dup: [], denied: []}; let matched = 0, looseHit = 0;
    for (const x of stm){
      let best = null, bd = 99;
      for (const p of pd){ if (p.used || c(r2(p.r.bankAmt)) !== c(x.amt)) continue; const d = dd(p.r.date, x.date); if (d <= 4 && d < bd){ best = p; bd = d; } }
      if (best){ best.used = true; matched++; if (best.loose) looseHit++; continue; }
      let where = "none";
      for (const [k, pool] of pools){ const h = pool.find(y => !y.used && c(Math.abs(+y.i.flow)) === c(x.amt) && dd(y.i.date, x.date) <= 4); if (h){ h.used = true; where = k; break; } }
      groups[where].push(x);
    }
    const extra = pd.filter(p => !p.used && !p.loose).map(p => p.r);
    const row = (d, a, note) => `<div class="tx" style="cursor:default"><span class="mid"><span class="d" style="display:block">${esc(d.desc)}</span><span class="c">${esc(short(d.date))}${note ? " • " + esc(note) : ""}</span></span><b class="num">${money(a)}</b></div>`;
    const sect = (title, list, extraHtml) => list.length ? `<div style="margin-top:12px"><b>${title} (${list.length})</b>${extraHtml || ""}<div class="list" style="margin-top:6px">${list.join("")}</div></div>` : "";
    const clean = !groups.none.length && !groups.review.length && !groups.dup.length && !groups.denied.length && !extra.length;
    S.reconSend = groups.none.length ? {items: groups.none.map(x => ({date: x.date, desc: x.desc, flow: x.flow})), src: RECON_SRCS.includes(src) ? src : "other", range: [from, to], name: "Statement check: " + label} : null;
    box.innerHTML = `<div class="panel" style="margin:0 0 12px"><b>Line by line: ${esc(label)}</b>
      <div class="small muted" style="margin-top:4px">${esc(SOURCES[src] || "Account")} • ${esc(short(from))} to ${esc(short(to))} • ${stm.length} purchase${stm.length === 1 ? "" : "s"} on the statement, ${matched} matched in Payday. Payments to cards and transfers are left out on both sides.${looseHit ? ` <b>${looseHit} of those matched charges have no account tag</b> (added by hand or from your old spreadsheet), so the total above doesn’t count them for this account.` : ""}</div>
      ${clean ? `<div style="margin-top:10px">✅ Every purchase on the statement is in Payday, and Payday has nothing extra.</div>` : ""}
      ${sect("On the statement, missing from Payday", groups.none.map(x => row(x, x.amt)), `<div class="row" style="margin:6px 0 0"><button class="btn sm" data-act="recon-send">Send these ${groups.none.length} to Review</button></div>`)}
      ${sect("On the statement, waiting in Review", groups.review.map(x => row(x, x.amt)), `<div class="small muted">Confirm them in Review and they’ll count.</div>`)}
      ${sect("On the statement, hidden as duplicates", groups.dup.map(x => row(x, x.amt)), `<div class="small muted">Payday thought these were the same as another charge. If both are real, restore one from Review.</div>`)}
      ${sect("On the statement, but you denied them", groups.denied.map(x => row(x, x.amt)))}
      ${sect("In Payday, not on the statement", extra.map(r => row(r, r.bankAmt, "filed in " + short(r.p) + " paycheck")), `<div class="small muted">Could be pending when the statement closed, filed under the wrong account, or counted twice.</div>`)}
    </div>`;
  }catch(e){ reconFail(e); }
}

/* =====================================================================
   3. HEALTH CHECK
   ===================================================================== */
function healthIssues(){
  const ign = new Set(S.settings.healthIgnore || []), out = [], today = todayIso(), all = [];
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => all.push({t, p})));
  for (const {t, p} of all){
    // Old spreadsheet entries keep the paycheck you put them in; only newer charges are checked.
    if (!t.pinP && t.src !== "sheet" && periodFor(t.date) !== p)
      out.push({key: "wrongp|" + t.id, kind: "wrongp", p, t, text: `“${t.desc}” is dated ${short(t.date)} but filed in the ${short(p)} paycheck`, fix: "Move to " + short(periodFor(t.date))});
    if (t.fund === "income" && (GAS_RE.test(t.desc) || STORE_OUT_RE.test(t.desc) || AMAZON_RE.test(t.desc)) && !/refund|return|cash ?back|reward/i.test(t.desc))
      out.push({key: "inc|" + t.id, kind: "inc", p, t, text: `“${t.desc}” (${money(+t.amount)}) looks like a purchase but is filed as Extra income`, fix: "Make it a Personal charge"});
    if (t.date > addDays(today, 1) || t.date < "2020-01-01")
      out.push({key: "date|" + t.id, kind: "date", p, t, text: `“${t.desc}” has an odd date: ${t.date}`, fix: "Edit"});
  }
  // possible double entries: same amount and place within 2 days
  const by = {}; all.forEach(x => { if (x.t.fund === "income" || x.t.fund === "savings") return; const k = r2(+x.t.amount).toFixed(2) + "|" + (norm(x.t.orig || x.t.desc) || ""); (by[k] = by[k] || []).push(x); });
  Object.values(by).forEach(g => { if (g.length < 2) return; g.sort((a,b) => a.t.date.localeCompare(b.t.date)); for (let i = 1; i < g.length; i++){ const a = g[i-1], b = g[i]; if (Math.abs(dayDiff(b.t.date, a.t.date)) <= 2 && (a.t.src !== "sheet" || b.t.src !== "sheet")) out.push({key: "dup|" + [a.t.id, b.t.id].sort().join("|"), kind: "dup", p: b.p, t: b.t, other: a, text: `Possible double entry: “${b.t.desc}” ${money(+b.t.amount)} on ${short(a.t.date)} and ${short(b.t.date)}`, fix: "Delete the second"}); } });
  // very large one-offs without a label
  const amts = all.filter(x => x.t.fund === "personal" && +x.t.amount > 0).map(x => +x.t.amount).sort((a,b) => a-b), med = amts.length ? amts[Math.floor(amts.length / 2)] : 0;
  all.forEach(({t, p}) => { if (t.fund === "personal" && +t.amount >= Math.max(300, med * 10) && !t.details && !t.oneoff && t.src !== "sheet") out.push({key: "big|" + t.id, kind: "big", p, t, text: `Large one-off: “${t.desc}” ${money(+t.amount)} on ${short(t.date)} has no label`, fix: "Add a label"}); });
  const seenK = new Set();
  return out.filter(x => !ign.has(x.key) && !seenK.has(x.key) && seenK.add(x.key));
}
function viewHealth(){
  const iss = healthIssues();
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Health check</h1></div>
  <p class="muted" style="margin:0 0 12px">Things that look off in your confirmed charges. Fix them, or tap “It’s fine” and Payday won’t mention that one again.</p>
  ${iss.length ? `<div class="list">${iss.map((x, i) => `<div style="padding:12px 14px;border-top:1px solid var(--line)"><div>${esc(x.text)}</div>
    <div class="row" style="margin-top:8px"><button class="btn sm" data-act="health-fix" data-i="${i}">${esc(x.fix)}</button><button class="btn ghost sm" data-act="health-ok" data-k="${esc(x.key)}">It’s fine</button></div></div>`).join("")}</div>` : `<div class="list"><div class="empty"><h3>All healthy</h3>Nothing looks off.</div></div>`}`;
}
function healthFix(i){
  const x = healthIssues()[i]; if (!x) return;
  const {t, p} = x;
  if (x.kind === "wrongp"){ const dest = periodFor(t.date); logHist({kind: "edits", text: `Moved “${t.desc}” to the ${short(dest)} paycheck`, edits: [{before: {p, t: clone(t), id: t.id}, afterP: dest}]}); S.periods[p].txns = S.periods[p].txns.filter(z => z.id !== t.id); S.periods[dest].txns.push(t); savePeriod(p); savePeriod(dest); toast("Moved."); }
  else if (x.kind === "inc"){ logHist({kind: "edits", text: `Changed “${t.desc}” to a Personal charge`, edits: [{before: {p, t: clone(t), id: t.id}, afterP: p}]}); t.fund = "personal"; savePeriod(p); toast("Now a Personal charge."); }
  else if (x.kind === "dup"){ logHist({kind: "delete", text: `Deleted double entry “${t.desc}” (${money(+t.amount)})`, list: [{p, t}]}); S.periods[p].txns = S.periods[p].txns.filter(z => z.id !== t.id); savePeriod(p); toast("Deleted. Undo it from Change history if needed."); }
  else { txSheet(t); return; }
  render();
}

/* =====================================================================
   4. FASTER MANUAL ADDS
   ===================================================================== */
function merchantIndex(){
  const m = {};
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (!t.desc) return; const k = t.desc.trim().toLowerCase(); const e = m[k] = m[k] || {desc: t.desc.trim(), n: 0, last: null}; e.n++; if (!e.last || t.date >= e.last.date) e.last = t; }));
  return Object.values(m).sort((a,b) => b.n - a.n);
}
function fillFromMerchant(){
  const el = $("#t-desc"); if (!el || !el.dataset.new) return;
  const e = merchantIndex().find(x => x.desc.toLowerCase() === el.value.trim().toLowerCase()); if (!e) return;
  const t = e.last;
  if (!$("#t-amt").value) $("#t-amt").value = r2(Math.abs(+t.amount)).toFixed(2);
  const btn = document.querySelector(`#fundPick [data-pickf="${t.fund}"]`); if (btn) btn.click();
  if ($("#t-cat") && t.cat) $("#t-cat").value = t.cat;
  $("#t-fillnote").textContent = `Filled from your last ${e.desc} charge (${short(t.date)}). Change anything you need.`;
}

/* =====================================================================
   5. SAVED SEARCHES
   ===================================================================== */
function savedSearchChips(){
  const ss = S.settings.savedSearches || [], active = (S.q || "") || Object.values(S.qf || {}).some(Boolean);
  return `<div class="row" style="gap:6px;margin:0 0 10px">${ss.map((x, i) => `<span class="row" style="gap:0;flex-wrap:nowrap"><button class="btn ghost sm" data-act="ss-use" data-i="${i}" style="border-radius:999px 0 0 999px;min-height:34px">🔖 ${esc(x.name)}</button><button class="btn ghost sm" data-act="ss-del" data-i="${i}" aria-label="Delete saved search ${esc(x.name)}" style="border-radius:0 999px 999px 0;min-height:34px;border-left:0;padding:4px 10px">✕</button></span>`).join("")}${active ? `<button class="btn ghost sm" data-act="ss-save" style="min-height:34px">Save this search</button>` : ""}</div>`;
}


/* ---------- tags ---------- */
const parseTags = v => [...new Set(String(v || "").split(",").map(x => x.trim().replace(/^#/, "")).filter(Boolean))].slice(0, 10);
function allTags(){
  const set = new Set(); periodList().forEach(p => (S.periods[p].txns || []).forEach(t => (t.tags || []).forEach(g => set.add(g)))); S.inbox.items.forEach(i => (i.tags || []).forEach(g => set.add(g)));
  return [...set].sort((a,b) => a.localeCompare(b));
}
function tagInput(id, tags){
  const all = allTags();
  return `<input class="input" id="${id}" value="${esc((tags || []).join(", "))}" placeholder="e.g. Mexico trip, Car repair" list="${id}-list" autocomplete="off"><datalist id="${id}-list">${all.map(g => `<option value="${esc(g)}">`).join("")}</datalist><small>Separate tags with commas.${all.length ? " Used before: " + esc(all.slice(0, 6).join(", ")) + (all.length > 6 ? "…" : "") : ""}</small>`;
}
function viewTags(){
  const m = {}; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => (t.tags || []).forEach(g => { m[g] = m[g] || {n: 0, spent: 0, from: t.date, to: t.date}; m[g].n++; if (t.fund !== "income" && t.fund !== "savings") m[g].spent += +t.amount || 0; if (t.date < m[g].from) m[g].from = t.date; if (t.date > m[g].to) m[g].to = t.date; })));
  const tags = Object.entries(m).sort((a,b) => b[1].spent - a[1].spent);
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Tags</h1></div>
  <p class="muted" style="margin:0 0 12px">Add tags when you edit a charge, or to several at once with Select on the Paycheck screen. Tap a tag to see its charges.</p>
  ${tags.length ? `<div class="list">${tags.map(([g, x]) => `<button class="tx" data-act="tag-open" data-g="${esc(g)}"><span class="mid"><span class="d" style="display:block">#${esc(g)}</span><span class="c">${x.n} charge${x.n===1?"":"s"}, ${esc(short(x.from))}${x.from !== x.to ? " to " + esc(short(x.to)) : ""}</span></span><span class="a num">${money(x.spent)}</span></button>`).join("")}</div>` : `<div class="list"><div class="empty">No tags yet.</div></div>`}`;
}

/* ---------- review sorting and account filter ---------- */
function visibleReview(){
  let items = pending();
  if (S.rsrc) items = items.filter(i => i.src === S.rsrc);
  const sort = S.rsort || "new", amt = i => Math.abs(i.flow);
  return items.sort(sort === "old" ? (a,b) => a.date.localeCompare(b.date) : sort === "big" ? (a,b) => amt(b) - amt(a) : sort === "small" ? (a,b) => amt(a) - amt(b) : (a,b) => b.date.localeCompare(a.date));
}
function reviewControls(){
  const all = pending(); if (all.length < 2 && !S.rsrc) return "";
  const srcs = [...new Set(all.map(i => i.src))];
  const opt = (list, val) => list.map(([v,l]) => `<option value="${esc(v)}" ${v===(val||"")?"selected":""}>${esc(l)}</option>`).join("");
  return `<div class="row" style="gap:8px;margin:0 0 10px">
    <select class="input" data-act="rsort" style="width:auto;min-height:38px;padding:6px 10px" aria-label="Sort">${opt([["new","Newest first"],["old","Oldest first"],["big","Biggest first"],["small","Smallest first"]], S.rsort || "new")}</select>
    <select class="input" data-act="rsrc" style="width:auto;min-height:38px;padding:6px 10px" aria-label="Account">${opt([["","All accounts (" + all.length + ")"], ...srcs.map(k => [k, `${SOURCES[k] || k} (${all.filter(i => i.src === k).length})`])], S.rsrc || "")}</select>
  </div>`;
}

/* ---------- closed paychecks are protected ---------- */
function isClosed(p){ return !!(p && S.periods[p] && S.periods[p].closed) && S.unlocked !== p; }
function closedGuard(p, act){
  openSheet(`<h2>This paycheck is closed</h2><p class="muted">You closed out the ${esc(short(p))} paycheck. Change it anyway? It stays unlocked until you leave the app.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="unlock-ok" data-p="${p}" data-then="${esc(JSON.stringify(act))}">Change it anyway</button></div>`);
}

/* ---------- import history ---------- */
function viewImports(){
  const log = S.inbox.importLog || [];
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="import" aria-label="Back to Import">${ICONS.left}</button>Import history</h1></div>
  <p class="muted" style="margin:0 0 12px">Every pull and statement import. Undo removes what’s still in Review from that import, and lets you import it again. Charges you already confirmed stay.</p>
  ${log.length ? `<div class="list">${log.map(x => { const left = S.inbox.items.filter(i => i.imp === x.id && (i.status === "pending" || i.status === "dup")).length;
    return `<div style="padding:12px 14px;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>${esc(x.name)}</b><span class="small muted">${esc(new Date(x.at).toLocaleString("en-US", {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"}))}</span></div>
      <div class="small muted">${x.total} from the file or bank: ${x.added} to Review${x.dups ? `, ${x.dups} duplicates` : ""}${x.skipped ? `, ${x.skipped} already imported` : ""}${x.paid ? `, ${x.paid} payments left out` : ""}${x.outside ? `, ${x.outside} outside the paycheck` : ""}${x.undone ? ". Undone." : ""}</div>
      ${!x.undone && left ? `<button class="btn ghost sm" style="margin-top:8px" data-act="imp-undo" data-id="${esc(x.id)}">Undo this import (${left} still in Review)</button>` : !x.undone ? `<div class="small muted" style="margin-top:6px">Nothing from this import is left in Review.</div>` : ""}</div>`; }).join("")}</div>` : `<div class="list"><div class="empty">No imports yet.</div></div>`}`;
}
function undoImport(id){
  const x = (S.inbox.importLog || []).find(z => z.id === id); if (!x) return;
  const gone = S.inbox.items.filter(i => i.imp === id && (i.status === "pending" || i.status === "dup"));
  const fps = new Set(gone.map(i => i.fp));
  S.inbox.items = S.inbox.items.filter(i => !gone.includes(i));
  S.inbox.seen = (S.inbox.seen || []).filter(f => !fps.has(f));
  x.undone = true; render(); saveInbox(); toast(`Removed ${gone.length} from Review. You can import that file again.`);
}

/* ---------- compare two paychecks ---------- */
function viewCompare(){
  const list = periodList(); if (list.length < 2) return `<div class="topbar"><h1>Compare</h1></div><p class="muted">You need at least two paychecks.</p>`;
  const A = S.cmpA && list.includes(S.cmpA) ? S.cmpA : list[list.length - 2], B = S.cmpB && list.includes(S.cmpB) ? S.cmpB : list[list.length - 1];
  const sum = p => { const c = calc(p), cats = {}, places = {}; (S.periods[p].txns || []).forEach(t => { if (t.fund === "income" || t.fund === "savings") return; const k = category(t); cats[k] = (cats[k] || 0) + (+t.amount || 0); const m = merchantOf(t); places[m] = (places[m] || 0) + (+t.amount || 0); }); return {c, cats, places}; };
  const a = sum(A), b = sum(B);
  const sel = (id, val) => `<select class="input" data-act="${id}" style="min-height:40px">${list.slice().reverse().map(p => `<option value="${p}" ${p===val?"selected":""}>${short(p)} to ${short(periodEnd(p))}</option>`).join("")}</select>`;
  // d is the change from the first paycheck to the second. Green is good, red is bad.
  const diffCell = (d, upIsGood) => { const bad = upIsGood ? d < -0.004 : d > 0.004, good = upIsGood ? d > 0.004 : d < -0.004; return `<span class="num" style="color:${bad ? "var(--neg)" : good ? "var(--pos)" : "var(--muted)"}">${d > 0.004 ? "+" : d < -0.004 ? "−" : ""}${money(Math.abs(d))}</span>`; };
  const row = (label, x, y, invert) => `<div style="display:grid;grid-template-columns:1fr 90px 90px 90px;gap:8px;padding:8px 14px;border-top:1px solid var(--line);align-items:center"><span style="min-width:0;overflow-wrap:anywhere">${esc(label)}</span><span class="num" style="text-align:right">${money(x)}</span><span class="num" style="text-align:right">${money(y)}</span><span style="text-align:right">${diffCell(y - x, invert)}</span></div>`;
  const head = `<div style="display:grid;grid-template-columns:1fr 90px 90px 90px;gap:8px;padding:8px 14px" class="small muted"><span></span><span style="text-align:right">${esc(short(A))}</span><span style="text-align:right">${esc(short(B))}</span><span style="text-align:right">Change</span></div>`;
  const cats = [...new Set([...Object.keys(a.cats), ...Object.keys(b.cats)])].sort((x, y) => Math.abs((b.cats[y]||0) - (a.cats[y]||0)) - Math.abs((b.cats[x]||0) - (a.cats[x]||0)));
  const places = [...new Set([...Object.keys(a.places), ...Object.keys(b.places)])].map(k => [k, (b.places[k]||0) - (a.places[k]||0)]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 8);
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="trends" aria-label="Back to Trends">${ICONS.left}</button>Compare paychecks</h1></div>
  <div class="grid2">${sel("cmp-a", A)}${sel("cmp-b", B)}</div>
  <div class="panel" style="padding:0;overflow:hidden"><div class="tablewrap">${head}
    ${row("Personal spent", a.c.personalSpent, b.c.personalSpent)}${row("Gas", a.c.gasSpent, b.c.gasSpent)}${row("Debt paid", a.c.debtSpent, b.c.debtSpent)}${row("Extra income", a.c.extra, b.c.extra, true)}${row("Moved to savings", a.c.savingsMoved, b.c.savingsMoved, true)}${row("Personal left", a.c.personalLeft, b.c.personalLeft, true)}</div></div>
  <div class="panel" style="padding:0;overflow:hidden"><h3 style="padding:12px 14px 0">By category</h3><div class="tablewrap">${head}${cats.map(k => row(k, a.cats[k] || 0, b.cats[k] || 0)).join("") || '<p class="muted" style="padding:0 14px 12px">Nothing yet.</p>'}</div></div>
  <div class="panel"><h3 style="margin-bottom:8px">Biggest changes by place</h3>${places.map(([k, d]) => `<div class="cat" style="grid-template-columns:1fr auto"><span>${esc(k)}</span>${diffCell(d)}</div>`).join("") || '<p class="muted">Nothing yet.</p>'}
    <p class="small muted" style="margin:8px 0 0">Change is from the ${esc(short(A))} paycheck to the ${esc(short(B))} paycheck. Green is better (less spent, more saved or earned), red is worse.</p></div>`;
}

/* ---------- calendar-month view ---------- */
function viewMonth(){
  const months = [...new Set(periodList().flatMap(p => (S.periods[p].txns || []).map(t => t.date.slice(0, 7))))].sort();
  const cur = todayIso().slice(0, 7);
  if (!months.includes(cur)) months.push(cur);
  const m = S.month && months.includes(S.month) ? S.month : cur, i = months.indexOf(m);
  const tx = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.date.startsWith(m)) tx.push({...t, p}); }));
  const sumF = f => r2(tx.filter(t => t.fund === f).reduce((a, t) => a + (+t.amount || 0), 0));
  const spent = r2(sumF("personal") + sumF("gas") + sumF("debt"));
  const cats = {}, accts = {}; tx.forEach(t => { if (t.fund === "income" || t.fund === "savings") return; const k = category(t); cats[k] = (cats[k] || 0) + (+t.amount || 0); if (t.src && t.src !== "sheet" && t.src !== "manual"){ accts[t.src] = (accts[t.src] || 0) + +(t.bank !== undefined ? t.bank : t.amount); } });
  const cl = Object.entries(cats).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]), cmax = Math.max(1, ...cl.map(c => c[1]));
  const byDay = {}; tx.slice().sort((a,b) => b.date.localeCompare(a.date)).forEach(t => (byDay[t.date] = byDay[t.date] || []).push(t));
  return `<div class="topbar home"><h1>Month</h1><div class="period-nav">
      <button class="iconbtn" data-act="month-prev" ${i <= 0 ? "disabled" : ""} aria-label="Previous month">${ICONS.left}</button>
      <div class="period-label">${esc(monthName(m))}<small>${tx.length} item${tx.length===1?"":"s"}</small></div>
      <button class="iconbtn" data-act="month-next" ${i >= months.length - 1 ? "disabled" : ""} aria-label="Next month">${ICONS.right}</button></div></div>
  <div class="seg" style="margin-bottom:12px"><button data-act="view-paycheck" aria-pressed="false">Paycheck</button><button aria-pressed="true">Month</button></div>
  <div class="stats"><div class="stat"><div class="v num">${money0(spent)}</div><div class="k">Spent</div></div><div class="stat"><div class="v num">${money0(sumF("income"))}</div><div class="k">Extra income</div></div><div class="stat"><div class="v num" style="color:var(--pos)">${money0(sumF("savings"))}</div><div class="k">To savings</div></div></div>
  ${spendCalendar(m, tx)}
  <div class="panel"><div class="small muted">Personal ${money(sumF("personal"))} • Gas ${money(sumF("gas"))} • Debt ${money(sumF("debt"))}</div></div>
  ${Object.keys(accts).length ? `<div class="panel"><h3 style="margin-bottom:6px">By account</h3><p class="small muted" style="margin:0 0 8px">Charges as the bank shows them, handy next to a statement.</p>${Object.entries(accts).map(([k, v]) => `<div class="cat" style="grid-template-columns:1fr auto auto"><span>${esc(SOURCES[k] || k)}</span><span class="num">${money(v)}</span><button class="btn ghost sm" data-act="recon-open" data-src="${esc(k)}" data-m="${m}" style="min-height:30px;padding:3px 10px">Match</button></div>`).join("")}</div>` : ""}
  <div class="panel"><h3 style="margin-bottom:8px">By category</h3>${cl.map(([k,v]) => `<div class="cat"><span>${esc(k)}</span><span class="b"><i style="width:${v/cmax*100}%"></i></span><span class="num">${money0(v)}</span></div>`).join("") || '<p class="muted">Nothing yet.</p>'}</div>
  ${Object.keys(byDay).filter(d => !S.mday || !S.mday.startsWith(m) || d === S.mday).map(d => `<div class="day"><div class="dh"><span>${esc(longDay(d))}</span></div><div class="list">${byDay[d].map(txRow).join("")}</div></div>`).join("") || `<div class="list"><div class="empty">Nothing this month yet.</div></div>`}`;
}


/* ---------- merge merchant names ---------- */
function merchantNames(){
  const m = {};
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "income") return; const d = String(t.desc || "").trim(); if (!d) return; const k = d.toLowerCase(); m[k] = m[k] || {name: d, n: 0, amt: 0}; m[k].n++; m[k].amt += +t.amount || 0; }));
  return Object.values(m);
}
function mergeSuggestions(){
  const mm = S.settings.merchantMerge || {}, groups = {};
  for (const x of merchantNames()){
    const w = (x.name.toLowerCase().match(/[a-z]{3,}/) || [])[0]; if (!w || ["the","and","payment","money","transfer","paypal","amazon","pos","debit","purchase","card"].includes(w)) continue;
    (groups[w] = groups[w] || []).push(x);
  }
  return Object.entries(groups).map(([w, xs]) => xs.filter(x => (mm[x.name.toLowerCase()] || x.name) !== (mm[xs[0].name.toLowerCase()] || xs[0].name) || xs.length > 1))
    .filter(xs => xs.length > 1 && new Set(xs.map(x => mm[x.name.toLowerCase()] || x.name)).size > 1)
    .map(xs => xs.sort((a,b) => b.n - a.n)).sort((a,b) => b.length - a.length).slice(0, 30);
}
function viewMerge(){
  const mm = S.settings.merchantMerge || {}, sug = mergeSuggestions();
  const merged = {}; Object.entries(mm).forEach(([k, v]) => (merged[v] = merged[v] || []).push(k));
  const q = (S.mq || "").toLowerCase(), names = merchantNames().filter(x => !q || x.name.toLowerCase().includes(q)).sort((a,b) => b.n - a.n).slice(0, 60);
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Merge merchant names</h1></div>
  <p class="muted" style="margin:0 0 12px">Names you merge are added up together in the merchant view, top places, Year in review, comparisons and subscriptions. The charges themselves don’t change.</p>
  ${sug.length ? `<h3 style="margin:6px 0">Suggestions</h3><div class="list">${sug.map((xs, i) => `<div style="padding:12px 14px;border-top:1px solid var(--line)"><div>${xs.map(x => `“${esc(x.name)}” <span class="muted small">(${x.n})</span>`).join(", ")}</div>
    <div class="row" style="margin-top:8px"><input class="input" data-merge-name="${i}" value="${esc(xs[0].name.replace(/\s*\(via paypal\)$/i, "").replace(/\.com$/i, "").replace(/^\w/, c => c.toUpperCase()))}" style="max-width:220px;min-height:38px" aria-label="Merged name"><button class="btn sm" data-act="merge-sug" data-i="${i}">Merge as this name</button></div></div>`).join("")}</div>` : ""}
  ${Object.keys(merged).length ? `<h3 style="margin:18px 0 6px">Merged</h3><div class="list">${Object.entries(merged).map(([v, ks]) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:10px 14px;border-top:1px solid var(--line)"><span><b>${esc(v)}</b><br><span class="small muted">${esc(ks.join(", "))}</span></span><button class="btn ghost sm" data-act="merge-undo" data-v="${esc(v)}">Unmerge</button></div>`).join("")}</div>` : ""}
  <h3 style="margin:18px 0 6px">Pick names to merge</h3>
  <input class="input" id="mq" type="search" value="${esc(S.mq || "")}" placeholder="Find a name" style="margin-bottom:8px">
  <div class="list" id="mlist">${names.map(x => `<label class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:8px 14px;border-top:1px solid var(--line);cursor:pointer"><span class="row" style="gap:10px;flex-wrap:nowrap"><input type="checkbox" class="rck" data-mpick="${esc(x.name)}" ${(S.mpick || []).includes(x.name) ? "checked" : ""}><span>${esc(x.name)}${mm[x.name.toLowerCase()] ? ` <span class="small muted">→ ${esc(mm[x.name.toLowerCase()])}</span>` : ""}</span></span><span class="small muted num">${x.n}×</span></label>`).join("")}</div>
  <div class="row" style="margin-top:10px"><input class="input" id="m-as" placeholder="Merged name" style="max-width:220px;min-height:38px"><button class="btn sm" data-act="merge-picked">Merge ${(S.mpick || []).length || ""} picked</button></div>`;
}
function applyMerge(names, as){
  as = as.trim(); if (!as || names.length < 1){ toast("Pick names and give the merged name."); return; }
  S.settings.merchantMerge = S.settings.merchantMerge || {};
  names.forEach(n => { S.settings.merchantMerge[n.trim().toLowerCase()] = as; });
  store.save("settings", S.settings); S.mpick = []; render(); toast(`Merged as “${as}”.`);
}

/* ---------- category over time ---------- */
function viewCatTime(){
  const cats = allCategories().concat(["Gas"]).filter((v, i, a) => a.indexOf(v) === i);
  const cat = S.ctCat && cats.includes(S.ctCat) ? S.ctCat : (cats.includes("Shopping") ? "Shopping" : cats[0]);
  const by = S.ctBy || "paycheck", pts = [];
  if (by === "paycheck") periodList().forEach(p => pts.push([short(p), r2((S.periods[p].txns || []).filter(t => t.fund !== "income" && t.fund !== "savings" && !t.oneoff && rawCategory(t) === cat).reduce((a, t) => a + (+t.amount || 0), 0))]));
  else { const m = {}; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund !== "income" && t.fund !== "savings" && !t.oneoff && rawCategory(t) === cat){ const k = t.date.slice(0, 7); m[k] = (m[k] || 0) + (+t.amount || 0); } })); Object.keys(m).sort().forEach(k => pts.push([monthName(k).slice(0, 3) + " " + k.slice(2, 4), r2(m[k])])); }
  const vals = pts.map(x => x[1]), nz = vals.filter(v => v > 0), avg = vals.length ? vals.reduce((a,b) => a + b, 0) / vals.length : 0;
  const hi = pts.reduce((a, x) => x[1] > a[1] ? x : a, ["", -1]), lo = pts.filter(x => x[1] > 0).reduce((a, x) => x[1] < a[1] ? x : a, ["", Infinity]);
  const W = 640, H = 220, max = Math.max(1, ...vals) * 1.1, bw = (W - 50) / Math.max(1, pts.length), y = v => H - 24 - (v / max) * (H - 40);
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="trends" aria-label="Back to Trends">${ICONS.left}</button>Category over time</h1></div>
  <div class="row" style="gap:8px;margin-bottom:12px"><select class="input" data-act="ct-cat" style="width:auto;min-height:40px">${cats.map(c => `<option value="${esc(c)}" ${c===cat?"selected":""}>${esc(catName(c))}</option>`).join("")}</select>
    <div class="seg"><button data-act="ct-by" data-v="paycheck" aria-pressed="${by==="paycheck"}">By paycheck</button><button data-act="ct-by" data-v="month" aria-pressed="${by==="month"}">By month</button></div></div>
  <div class="stats"><div class="stat"><div class="v num">${money0(avg)}</div><div class="k">Average per ${by}</div></div><div class="stat"><div class="v num">${hi[1] > 0 ? money0(hi[1]) : "$0"}</div><div class="k">Highest${hi[1] > 0 ? ", " + esc(hi[0]) : ""}</div></div><div class="stat"><div class="v num">${lo[1] !== Infinity ? money0(lo[1]) : "$0"}</div><div class="k">Lowest${lo[1] !== Infinity ? ", " + esc(lo[0]) : ""}</div></div></div>
  <div class="panel"><div class="tablewrap"><svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(catName(cat))} over time">
    <line x1="40" x2="${W-6}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--ink)" stroke-dasharray="4 4"/><text x="36" y="${y(avg)+4}" text-anchor="end">avg</text>
    ${pts.map((x, i) => { const bx = 44 + i * bw + bw * .15; return `<rect x="${bx}" y="${y(x[1])}" width="${bw*.7}" height="${Math.max(0, H - 24 - y(x[1]))}" rx="3" fill="var(--personal)"><title>${esc(x[0])}: ${money(x[1])}</title></rect>${pts.length <= 14 || i % 2 === 0 ? `<text x="${bx + bw*.35}" y="${H-8}" text-anchor="middle">${esc(x[0])}</text>` : ""}`; }).join("")}
  </svg></div><p class="small muted" style="margin:6px 0 0">${nz.length} of ${pts.length} ${by}s had ${esc(catName(cat))} spending. The dashed line is the average.</p></div>`;
}

/* ---------- subscription list (just a list) ---------- */
function findSubscriptions(){
  const ign = new Set(S.settings.subIgnore || []), g = {};
  periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "income" || t.fund === "savings" || +t.amount <= 0 || t.oneoff) return; const m = merchantOf(t); (g[m] = g[m] || []).push(t); }));
  const out = [];
  for (const [m, list] of Object.entries(g)){
    if (ign.has(m) || list.length < 2) continue;
    list.sort((a,b) => a.date.localeCompare(b.date));
    const amts = list.map(t => +t.amount).sort((a,b) => a-b), med = amts[Math.floor(amts.length/2)];
    const steady = list.filter(t => Math.abs(+t.amount - med) <= Math.max(1, med * 0.15));
    if (steady.length < 2) continue;
    const gaps = []; for (let i = 1; i < steady.length; i++) gaps.push(dayDiff(steady[i].date, steady[i-1].date));
    gaps.sort((a,b) => a-b); const gap = gaps[Math.floor(gaps.length/2)];
    let freq = null, perYear = 0;
    if (gap >= 26 && gap <= 35 && steady.length >= 3){ freq = "Monthly"; perYear = 12; }
    else if (gap >= 12 && gap <= 16 && steady.length >= 3){ freq = "Every 2 weeks"; perYear = 26; }
    else if (gap >= 6 && gap <= 8 && steady.length >= 4){ freq = "Weekly"; perYear = 52; }
    else if (gap >= 85 && gap <= 95 && steady.length >= 2){ freq = "Every 3 months"; perYear = 4; }
    else if (gap >= 350 && gap <= 380){ freq = "Yearly"; perYear = 1; }
    if (!freq) continue;
    const last = steady[steady.length - 1];
    if (dayDiff(todayIso(), last.date) > gap * 2.5) continue; // stopped
    out.push({name: m, price: +last.amount, freq, perYear: r2(+last.amount * perYear), last: last.date, n: steady.length});
  }
  return out.sort((a,b) => b.perYear - a.perYear);
}
function viewSubs(){
  const subs = findSubscriptions().filter(x => !(S.settings.subCanceled || {})[x.name]), total = r2(subs.reduce((a, x) => a + x.perYear, 0));
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="trends" aria-label="Back to Trends">${ICONS.left}</button>Subscriptions</h1></div>
  <p class="muted" style="margin:0 0 12px">Charges that repeat at a steady price. Just a list: nothing here changes your numbers.${subs.length ? ` Together about <b style="color:var(--ink)">${money0(total)} a year</b>.` : ""}</p>
  ${subs.length ? `<div class="list">${subs.map(x => `<div style="padding:12px 14px;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><button class="linkish" data-act="merchant" data-q="${esc(x.name)}" data-o="">${esc(x.name)}</button><b class="num">${money(x.price)}</b></div>
    <div class="small muted">${esc(x.freq)} • last charged ${esc(short(x.last))} • ${money(x.perYear)} a year • seen ${x.n} times</div>
    ${(() => { const pc = priceChange(x.name); return pc ? `<div class="small" style="margin-top:4px;color:${pc.to > pc.from ? "var(--neg)" : "var(--pos)"}">Price ${pc.to > pc.from ? "went up" : "went down"} from ${money(pc.from)} to ${money(pc.to)} in ${esc(MON[+pc.date.slice(5,7)-1])}: ${pc.to > pc.from ? "+" : "−"}${money(Math.abs(pc.to - pc.from) * (x.perYear / x.price))} a year.</div>` : ""; })()}
    <div class="row" style="margin-top:6px"><button class="btn ghost sm" style="min-height:30px;padding:3px 10px" data-act="sub-cancel" data-n="${esc(x.name)}">I canceled it</button><button class="btn ghost sm" style="min-height:30px;padding:3px 10px" data-act="sub-ignore" data-n="${esc(x.name)}">Not a subscription</button></div></div>`).join("")}</div>` : `<div class="list"><div class="empty">No repeating charges found yet.</div></div>`}
  ${Object.keys(S.settings.subCanceled || {}).length ? `<h3 style="margin:18px 0 6px">Canceled</h3><p class="small muted" style="margin:0 0 8px">If one of these charges you again, Review flags it in red.</p><div class="list">${Object.entries(S.settings.subCanceled).map(([n, d]) => `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:10px 14px;border-top:1px solid var(--line)"><span><b>${esc(n)}</b><br><span class="small muted">Canceled ${esc(short(d))}</span></span><button class="btn ghost sm" data-act="sub-uncancel" data-n="${esc(n)}">Undo</button></div>`).join("")}</div>` : ""}`;
}

/* ---------- starred charges ---------- */
function starredList(){
  const out = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.star) out.push({...t, p}); }));
  return out.sort((a,b) => b.date.localeCompare(a.date));
}
function viewStarred(){
  const st = starredList();
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="home" aria-label="Back to Paycheck">${ICONS.left}</button>Starred</h1></div>
  <p class="muted" style="margin:0 0 12px">Charges you starred to follow up on. Tap one to edit, or un-star it when you’re done.</p>
  ${st.length ? `<div class="list">${st.map(t => `<div style="border-top:1px solid var(--line)">${txRow(t)}<div class="row" style="justify-content:space-between;padding:0 14px 10px;flex-wrap:nowrap"><span class="small" style="overflow-wrap:anywhere">${t.star.note ? "📝 " + esc(t.star.note) : '<span class="muted">No note</span>'}</span><button class="btn ghost sm" data-act="unstar" data-id="${esc(t.id)}" style="min-height:30px;padding:3px 10px">Un-star</button></div></div>`).join("")}</div>` : `<div class="list"><div class="empty">Nothing starred. Open any charge and tap ☆ Star.</div></div>`}`;
}

/* ---------- one-page paycheck report (print or save as PDF) ---------- */
function printReport(p){
  const per = S.periods[p], c = calc(p), L = savingsLedger(p), tx = (per.txns || []).slice().sort((a,b) => a.date.localeCompare(b.date));
  const sec = (title, f) => { const rows = tx.filter(t => t.fund === f); if (!rows.length) return ""; return `<h3>${title} <span>${money(rows.reduce((a, t) => a + (+t.amount || 0), 0))}</span></h3><table>${rows.map(t => `<tr><td>${esc(short(t.date))}</td><td>${esc(t.desc)}${t.details ? ` <i>(${esc(t.details)})</i>` : ""}${(t.tags || []).length ? " " + t.tags.map(g => "#" + esc(g)).join(" ") : ""}${t.star ? " ★" : ""}</td><td>${esc(category(t))}</td><td class="r">${money(+t.amount)}</td></tr>`).join("")}</table>`; };
  const html = `<div class="rep"><h1>Paycheck ${esc(short(p))} – ${esc(short(periodEnd(p)))}, ${p.slice(0,4)}</h1>
    <p class="sub">Paycheck ${money(c.pay)}${c.extra ? ` + extra income ${money(c.extra)}` : ""}${per.closed ? " • Closed " + esc(new Date(per.closed.at).toLocaleDateString("en-US", {month:"short", day:"numeric"})) : ""}</p>
    ${per.note ? `<p class="note">📝 ${esc(per.note)}</p>` : ""}
    <div class="boxes">
      <div><b>Personal</b>${money(c.personalSpent)} of ${money(r2(c.personalBudget + c.rolledIn))}<br><span>${c.personalLeft >= 0 ? money(c.personalLeft) + " left" : money(-c.personalLeft) + " over"}</span></div>
      <div><b>Gas</b>${money(c.gasSpent)} of ${money(c.gasBudget)}</div>
      <div><b>Savings</b>${money(c.savings)} owed${L ? `<br><span>${money(L.moved)} moved</span>` : ""}</div>
      <div><b>Debt</b>${money(c.debtSpent)} paid</div>
    </div>
    ${c.owedIn ? `<p class="sub">Started ${money(c.owedIn)} behind from the paycheck before.</p>` : c.rolledIn ? `<p class="sub">Started with ${money(c.rolledIn)} left over from the paycheck before.</p>` : ""}
    ${(() => { const ins = insights(p); return ins.length ? `<p class="note">${ins.map(esc).join("<br>")}</p>` : ""; })()}
    ${sec("Personal", "personal")}${sec("Gas", "gas")}${sec("Debt", "debt")}${sec("Extra income", "income")}${sec("Moved to savings", "savings")}
    <p class="foot">Made with Payday v${APP_VERSION} on ${esc(new Date().toLocaleDateString("en-US", {month:"short", day:"numeric", year:"numeric"}))}</p></div>`;
  let root = $("#printRoot"); if (!root){ root = document.createElement("div"); root.id = "printRoot"; document.body.appendChild(root); }
  root.innerHTML = html; document.body.classList.add("printing");
  const done = () => { document.body.classList.remove("printing"); root.innerHTML = ""; window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
}

/* ---------- sync status ---------- */
const SYNC = {pending: 0, fromCache: false, at: 0};
function syncLabel(){
  if (!store.cloud) return FB.user === null && fbConfig() ? "Not syncing (signed out)" : fbConfig() ? "Connecting…" : "This device only";
  if (!navigator.onLine) return SYNC.pending ? `Offline, ${SYNC.pending} change${SYNC.pending===1?"":"s"} waiting to upload` : "Offline, will catch up";
  if (SYNC.pending) return `Uploading ${SYNC.pending} change${SYNC.pending===1?"":"s"}…`;
  return SYNC.at ? `Synced ${new Date(SYNC.at).toLocaleTimeString("en-US", {hour:"numeric", minute:"2-digit"})}` : "Synced";
}
function syncDot(){ const l = syncLabel(); return /^Synced/.test(l) ? "🟢" : /Uploading|Connecting/.test(l) ? "🟡" : /Offline/.test(l) ? "🟠" : "⚪"; }
function paintSync(){ document.querySelectorAll("[data-sync]").forEach(el => { el.textContent = syncDot() + " " + syncLabel(); }); }
window.addEventListener("online", paintSync); window.addEventListener("offline", paintSync);

/* ---------- what changed while you were away ---------- */
function deviceId(){ let d = lsGet("payday-dev"); if (!d){ d = uid(); lsSet("payday-dev", d); } return d; }
const deviceName = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? "phone" : "PC";
function awaySummary(){
  const seen = +(lsGet("payday-lastseen") || 0), me = deviceId(); if (!seen) return null;
  const es = ((S.hist && S.hist.entries) || []).filter(e => e.at > seen && e.dev && e.dev !== me && !e.undone);
  const imps = (S.inbox.importLog || []).filter(x => x.at > seen && x.dev && x.dev !== me);
  if (!es.length && !imps.length) return null;
  const n = k => es.filter(e => e.kind === k);
  const count = list => list.reduce((a, e) => a + ((e.items || e.list || e.edits || []).length || 1), 0);
  const parts = [];
  if (imps.length) parts.push(`${imps.reduce((a, x) => a + (x.added || 0), 0)} new charges pulled or imported`);
  if (n("confirm").length) parts.push(`${count(n("confirm"))} charges confirmed`);
  if (n("deny").length) parts.push(`${count(n("deny"))} denied`);
  if (n("add").length) parts.push(`${n("add").length} added by hand`);
  if (n("edit").length + n("edits").length) parts.push(`${n("edit").length + count(n("edits"))} edited`);
  if (n("delete").length) parts.push(`${count(n("delete"))} deleted`);
  const closed = n("note").filter(e => /^Closed out/.test(e.text)); if (closed.length) parts.push(closed.map(e => e.text.replace(/^Closed out/, "closed")).join(", "));
  const where = [...new Set([...es, ...imps].map(e => e.devName || "other device"))].join(" and ");
  return parts.length ? {where, text: parts.join(", ")} : null;
}


/* ---------- tidier Settings: each section folds, plus search ---------- */
function enhanceSettings(){
  const open = S.setOpen || (S.setOpen = new Set(["Update the app"]));
  const q = (S.setq || "").trim().toLowerCase();
  document.querySelectorAll("#main > .panel").forEach(pn => {
    const h = pn.querySelector(":scope > h2"); if (!h) return;
    const title = h.textContent.trim(); h.classList.add("foldable"); h.setAttribute("role", "button"); h.tabIndex = 0;
    h.dataset.fold = title;
    const text = pn.textContent.toLowerCase();
    if (q){ const hit = text.includes(q); pn.style.display = hit ? "" : "none"; pn.classList.toggle("fold", !hit);
      pn.querySelectorAll("button,label.btn").forEach(b => b.classList.toggle("hit", b.textContent.toLowerCase().includes(q))); }
    else { pn.style.display = ""; pn.classList.toggle("fold", !open.has(title)); pn.querySelectorAll(".hit").forEach(b => b.classList.remove("hit")); }
  });
}

/* ---------- jump anywhere ---------- */
const JUMPS = [
  ["Paycheck", "home main funds", () => go("home")], ["Review", "confirm deny", () => go("review")], ["Import a statement", "csv pdf file", () => go("import")],
  ["Accounts and bank pulls", "plaid chase paypal pull", () => go("accounts")], ["Trends", "charts", () => go("trends")], ["Settings", "options", () => go("settings")],
  ["Search all charges", "find", () => { S.qMode = "all"; go("search"); }], ["Amazon charges and orders", "amazon orders label", () => { S.qMode = "amazon"; go("search"); }],
  ["Month view", "calendar month", () => { S.month = null; go("month"); }], ["Year in review", "annual summary", () => go("year")],
  ["Compare paychecks", "side by side", () => go("compare")], ["Category over time", "chart category", () => go("cattime")],
  ["Subscriptions", "recurring repeating canceled", () => go("subs")], ["Starred charges", "follow up star", () => go("starred")],
  ["Tags", "hashtag", () => go("tags")], ["Your categories", "category rename", () => go("cats")], ["Your rules", "always rename split direction learned", () => go("rules")],
  ["Merge merchant names", "merge combine names", () => { S.mpick = []; go("merge"); }], ["Match a statement", "reconcile statement total", () => reconSheet()],
  ["Health check", "problems issues duplicates", () => go("health")], ["Change history", "undo log", () => go("history")],
  ["Check merges", "duplicates hidden", () => go("merges")], ["Import history", "undo import pulls", () => go("imports")],
  ["Savings goals", "goal target", () => { go("home"); setTimeout(goalsSheet, 50); }], ["Moved money to savings", "i moved it savings", () => movedSheet()],
  ["Close out a paycheck", "checklist closeout", () => { const d = closeoutDue()[0] || periodList().slice(-1)[0]; if (d) closeoutSheet(d); }],
  ["Paycheck report (PDF)", "print pdf report", () => printReport(periodList()[S.pIdx === null || S.pIdx >= periodList().length ? periodList().length - 1 : S.pIdx])],
  ["Export like my spreadsheet", "xlsx excel export", () => xlsxSheet()], ["Download receipts", "receipt photos zip", () => receiptsSheet()], ["Spending calendar", "calendar heatmap days", () => { S.month = null; go("month"); }], ["Back up now", "backup save file", () => backupData()], ["What’s new", "version changes", () => whatsNewSheet()], ["Paste from PayPal", "paste copy activity page text paypal card", () => { go("import"); setTimeout(pasteSheet, 60); }], ["Help", "how does guide explain", () => go("help")], ["More charts", "paycheck history income sources savings over time weekday weekend new places biggest account charge size", () => go("charts")], ["Restore one paycheck", "restore backup single", () => rpSheet()]
];
function jumpSheet(){
  S.jsel = 0;
  openSheet(`<h2>Jump to</h2><input class="input" id="jq" type="search" placeholder="Type a screen or a charge" autocomplete="off" style="margin-bottom:10px"><div id="jres">${jumpResults("")}</div>`);
}
function jumpResults(q){
  q = q.trim().toLowerCase();
  const screens = JUMPS.map((j, i) => ({j, i})).filter(({j}) => !q || (j[0] + " " + j[1]).toLowerCase().includes(q)).slice(0, q ? 8 : 12);
  const charges = []; if (q.length >= 2) periodList().slice().reverse().forEach(p => (S.periods[p].txns || []).forEach(t => { if (charges.length < 8 && ((t.desc || "") + " " + (t.details || "")).toLowerCase().includes(q)) charges.push({t, p}); }));
  S.jlist = [...screens.map(x => ({type: "s", i: x.i})), ...charges.map(x => ({type: "t", id: x.t.id}))];
  S.jsel = Math.min(S.jsel || 0, Math.max(0, S.jlist.length - 1));
  let k = 0;
  return `${screens.length ? `<div class="list">${screens.map(({j, i}) => `<button class="tx ${k === S.jsel ? "kfocus" : ""}" data-act="jump-go" data-k="${k++}"><span class="mid"><span class="d">${esc(j[0])}</span></span><span class="small muted">→</span></button>`).join("")}</div>` : ""}
    ${charges.length ? `<h3 style="margin:12px 0 6px">Charges</h3><div class="list">${charges.map(({t, p}) => `<button class="tx ${k === S.jsel ? "kfocus" : ""}" data-act="jump-go" data-k="${k++}"><span class="mid"><span class="d" style="display:block">${esc(t.desc)}</span><span class="c">${esc(short(t.date))} • ${esc(short(p))} paycheck</span></span><span class="a num">${money(+t.amount)}</span></button>`).join("")}</div>` : ""}
    ${!screens.length && !charges.length ? `<p class="muted">Nothing matches.</p>` : ""}`;
}
function jumpGo(k){
  const x = (S.jlist || [])[k]; if (!x) return; closeSheet();
  if (x.type === "s") JUMPS[x.i][2]();
  else { const f = findTx(x.id); if (f){ if (isClosed(f.p)) closedGuard(f.p, {type: "edit", id: x.id}); else txSheet(f.t); } }
}

/* ---------- canceled subscriptions + price changes ---------- */
function canceledHit(it){
  const c = S.settings.subCanceled || {}, m = merchantOf(it), when = c[m];
  return when && it.date > when && it.flow < 0 ? {name: m, when} : null;
}
function priceChange(name){
  const list = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund !== "income" && t.fund !== "savings" && +t.amount > 0 && merchantOf(t) === name) list.push(t); }));
  list.sort((a,b) => a.date.localeCompare(b.date));
  for (let i = list.length - 1; i > 0; i--){
    const a = +list[i-1].amount, b = +list[i].amount;
    if (Math.abs(a - b) > 0.009 && Math.abs(a - b) <= Math.max(1, a * 0.35)) return {from: a, to: b, date: list[i].date};
  }
  return null;
}

/* ---------- receipt photos (kept in Firebase, not on the device) ---------- */
function receiptRef(id){ return store.cloud ? FB.db.collection("users").doc(store.cloud.uid).collection("receipts").doc(id) : null; }
async function shrinkImage(file){
  const url = URL.createObjectURL(file);
  try{
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 1100, k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let q = 0.62, data = c.toDataURL("image/jpeg", q);
    while (data.length > 700000 && q > 0.3){ q -= 0.1; data = c.toDataURL("image/jpeg", q); }
    return data;
  } finally { URL.revokeObjectURL(url); }
}
async function attachReceipt(id, file){
  const ref = receiptRef(id); if (!ref){ toast("Turn on sync in Settings to keep receipt photos."); return; }
  const f = findTx(id); if (!f) return;
  try{
    toast("Saving the photo…");
    const data = await shrinkImage(file);
    await ref.set({data, at: Date.now()});
    f.t.rcpt = true; savePeriod(f.p); toast("Receipt saved."); txSheet(f.t);
  }catch(e){ toast("Couldn’t save that photo. Try a different one."); }
}
async function loadReceipt(id){
  const ref = receiptRef(id), box = $("#rcpt-box"); if (!ref || !box) return;
  try{ const d = await ref.get(); if (d.exists && $("#rcpt-box")) $("#rcpt-box").innerHTML = `<img src="${d.data().data}" alt="Receipt" style="max-width:100%;max-height:220px;border-radius:10px;cursor:zoom-in" data-act="rcpt-full">`; else if ($("#rcpt-box")) $("#rcpt-box").textContent = "Photo not found."; }
  catch(e){ if ($("#rcpt-box")) $("#rcpt-box").textContent = "Couldn’t load the photo. Check your connection."; }
}

/* ---------- paycheck insights (information only) ---------- */
function insights(p){
  const list = periodList(), i = list.indexOf(p), prev = list.slice(Math.max(0, i - 6), i); if (!prev.length) return [];
  const catsOf = q => { const m = {}; (S.periods[q].txns || []).forEach(t => { if (t.fund === "personal" && +t.amount > 0 && !t.oneoff){ const k = category(t); m[k] = (m[k] || 0) + +t.amount; } }); return m; };
  const now = catsOf(p), out = [];
  Object.entries(now).forEach(([k, v]) => { const avg = prev.reduce((a, q) => a + (catsOf(q)[k] || 0), 0) / prev.length; if (v >= Math.max(avg * 2, avg + 40) && v >= 40) out.push([v - avg, `${k} was ${money0(v)}, ${avg > 1 ? `about ${Math.round(v / avg * 10) / 10}× your usual ${money0(avg)}` : "more than usual"}.`]); });
  const cnt = q => { const m = {}; (S.periods[q].txns || []).forEach(t => { if (t.fund !== "income" && t.fund !== "savings"){ const k = merchantOf(t); m[k] = (m[k] || 0) + 1; } }); return m; };
  const cNow = cnt(p), cPrevMax = {}; list.slice(0, i).forEach(q => Object.entries(cnt(q)).forEach(([k, n]) => { cPrevMax[k] = Math.max(cPrevMax[k] || 0, n); }));
  Object.entries(cNow).forEach(([k, n]) => { if (n >= 4 && n > (cPrevMax[k] || 0)) out.push([n * 10, `${k}: ${n} charges, your most in one paycheck.`]); });
  const spent = calc(p).personalSpent, prevSpent = prev.map(q => calc(q).personalSpent);
  if (prevSpent.length >= 3 && spent < Math.min(...prevSpent)) out.push([500, `Lowest Personal spending in ${prevSpent.length + 1} paychecks: ${money0(spent)}.`]);
  const L = savingsLedger(p); if (L && L.left <= 0.004 && L.owed > 0) out.push([400, "All savings moved."]);
  return out.sort((a,b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
}


/* ---------- filter a paycheck's list ---------- */
function payFilterBar(all){
  const PF = S.pf || {}, has = f => all.some(f);
  const chip = (key, val, label) => `<button data-act="pf" data-k="${key}" data-v="${esc(val)}" aria-pressed="${String(PF[key] || "") === String(val)}">${label}</button>`;
  const cats = [...new Set(all.map(t => rawCategory(t)))].sort(), tags = [...new Set(all.flatMap(t => t.tags || []))].sort();
  const on = Object.values(PF).some(Boolean);
  return `<div class="seg" style="margin:18px 0 0">${chip("fund", "", "All")}${[["personal","Personal"],["gas","Gas"],["debt","Debt"],["income","Extra income"],["savings","Savings"]].filter(([f]) => has(t => t.fund === f)).map(([f, l]) => chip("fund", f, l)).join("")}
    ${has(t => t.star) ? chip("star", "1", "★ Starred") : ""}${has(t => t.rcpt) ? chip("rcpt", "1", "📎 Receipt") : ""}
    <select class="input" data-act="pf-cat" style="width:auto;min-height:34px;padding:4px 8px;font-size:14px" aria-label="Category"><option value="">Any category</option>${cats.map(c => `<option value="${esc(c)}" ${PF.cat === c ? "selected" : ""}>${esc(catName(c))}</option>`).join("")}</select>
    ${tags.length ? `<select class="input" data-act="pf-tag" style="width:auto;min-height:34px;padding:4px 8px;font-size:14px" aria-label="Tag"><option value="">Any tag</option>${tags.map(g => `<option value="${esc(g)}" ${PF.tag === g ? "selected" : ""}>#${esc(g)}</option>`).join("")}</select>` : ""}
    ${on ? `<button data-act="pf-clear">Clear</button>` : ""}</div>`;
}

/* ---------- link from the Amazon orders list ---------- */
function amzPickChargeSheet(key){
  const sh = amzFind(key); if (!sh) return;
  const used = amzLinkedKeys();
  const cs = amzCharges().filter(c => !c.ref.amz).map(c => ({c, diff: Math.abs(c.amt - sh.total), days: dayDiff(c.date, sh.ship || sh.date)})).filter(x => Math.abs(x.days) <= 21).sort((a,b) => a.diff - b.diff || Math.abs(a.days) - Math.abs(b.days)).slice(0, 20);
  openSheet(`<h2>Which charge is this order?</h2><p class="muted" style="margin:-6px 0 12px">${esc(amzLabel(sh))}: ${money(sh.total)}, shipped ${esc(short(sh.ship))}. Closest amounts first.</p>
    ${cs.length ? `<div class="list">${cs.map(x => `<div class="tx" style="cursor:default"><span class="mid"><span class="d" style="display:block">${esc(x.c.ref.desc)}</span><span class="c">${esc(short(x.c.date))}${x.c.kind === "rv" ? " • In Review" : ""}${x.diff < 0.015 ? " • exact amount" : ""}</span></span><span style="text-align:right"><span class="a num" style="display:block">${money(x.c.amt)}</span><button class="btn sm" style="margin-top:6px" data-act="amz-link" data-k="${esc(x.c.kind)}|${esc(x.c.p || "")}|${esc(x.c.ref.id)}" data-key="${esc(key)}">Link</button></span></div>`).join("")}</div>` : `<p class="muted">No unlinked Amazon charges within 3 weeks of this order.</p>`}`);
}

/* ---------- spending calendar ---------- */
function spendCalendar(m, tx){
  const [y, mo] = m.split("-").map(Number), first = new Date(y, mo - 1, 1), days = new Date(y, mo, 0).getDate();
  const per = {}; tx.forEach(t => { if (["personal","gas","debt"].includes(t.fund)) per[t.date] = (per[t.date] || 0) + (+t.amount || 0); });
  const max = Math.max(1, ...Object.values(per).filter(v => v > 0)), sel = S.mday;
  const cells = []; for (let i = 0; i < first.getDay(); i++) cells.push(`<span></span>`);
  for (let d = 1; d <= days; d++){
    const key = `${m}-${pad(d)}`, v = per[key] || 0, a = v > 0 ? 0.15 + 0.85 * Math.min(1, v / max) : 0;
    cells.push(`<button class="cal-d ${sel === key ? "on" : ""}" data-act="mday" data-d="${key}" style="${v > 0 ? `background:rgba(255,214,0,${a.toFixed(2)});color:#161616` : ""}" aria-label="${esc(longDay(key))}: ${money(v)}" title="${money(v)}"><b>${d}</b>${v > 0 ? `<i>${money0(v)}</i>` : ""}</button>`);
  }
  return `<div class="panel"><h3 style="margin-bottom:8px">Spending calendar</h3><div class="cal">${["S","M","T","W","T","F","S"].map(x => `<span class="cal-h">${x}</span>`).join("")}${cells.join("")}</div>
    <p class="small muted" style="margin:8px 0 0">Darker days had more spending (Personal, Gas and Debt). Tap a day to see its charges${sel ? ` • <button class="linkish small" data-act="mday" data-d="" style="text-decoration:underline">show all days</button>` : ""}.</p></div>`;
}

/* ---------- backup check ---------- */
async function verifyDriveBackup(){
  if (!FB.user){ toast("Sign in with Google first."); return; }
  S.bcheck = {busy: true}; render();
  try{
    await getDriveToken();
    const API = "https://www.googleapis.com/drive/v3/files";
    const q = encodeURIComponent("name='Payday backups' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    const folder = ((await driveFetch(`${API}?q=${q}&fields=files(id)`)).files || [])[0];
    if (!folder){ S.bcheck = {ok: false, msg: "No “Payday backups” folder in your Drive yet. Tap Back up to Drive now."}; render(); return; }
    const q2 = encodeURIComponent(`'${folder.id}' in parents and trashed=false`);
    const files = ((await driveFetch(`${API}?q=${q2}&fields=files(id,name,size,modifiedTime)&orderBy=modifiedTime desc&pageSize=10`)).files || []).filter(f => /^payday-backup-/.test(f.name));
    if (!files.length){ S.bcheck = {ok: false, msg: "The backups folder is empty. Tap Back up to Drive now."}; render(); return; }
    const f = files[0];
    const r = await fetch(`${API}/${f.id}?alt=media`, {headers: {Authorization: "Bearer " + driveTok.token}});
    const data = JSON.parse(await r.text());
    if (!data || data.app !== "payday" || !data.docs) throw new Error("bad");
    const ps = Object.keys(data.docs).filter(k => k.startsWith("p-")), tx = ps.reduce((a, k) => a + ((data.docs[k].txns || []).length), 0);
    const age = Math.round((Date.now() - new Date(f.modifiedTime).getTime()) / 864e5);
    S.bcheck = {ok: age <= 3, at: Date.now(), msg: `Newest backup (${esc(f.name.replace(/^payday-backup-|\.json$/g, ""))}) opened fine: ${ps.length} paychecks, ${tx} transactions.${age > 3 ? ` But it’s ${age} days old, so daily backups may have stopped. Tap Back up to Drive now.` : ""} ${files.length >= 10 ? "10+" : files.length} backups in the folder.`};
    lsSet("payday-bcheck", JSON.stringify({at: Date.now(), ok: S.bcheck.ok}));
  }catch(e){
    S.bcheck = {ok: false, msg: e && e.code === "auth/popup-closed-by-user" ? "Check cancelled." : "Couldn’t open the newest backup. It may be damaged. Tap Back up to Drive now, then check again."};
  }
  render();
}
function backupWarning(){
  if (!FB.user || !driveOn()) return null;
  const last = lsGet("payday-drive-last"); if (!last) return "No Google Drive backup yet.";
  const age = Math.round((toD(todayIso()) - toD(last)) / 864e5);
  return age > 7 ? `Your last Google Drive backup was ${age} days ago.` : null;
}

/* ---------- download all receipts ---------- */
function receiptsSheet(){
  const list = periodList(), cur = list[S.pIdx === null || S.pIdx >= list.length ? list.length - 1 : S.pIdx];
  const count = (from, to) => list.reduce((a, p) => a + (S.periods[p].txns || []).filter(t => t.rcpt && t.date >= from && t.date <= to).length, 0);
  const m = todayIso().slice(0, 7), y = todayIso().slice(0, 4);
  const opts = [["pay", `The ${short(cur)} paycheck`, cur, periodEnd(cur)], ["month", `This month (${monthName(m)})`, m + "-01", m + "-31"], ["year", `This year (${y})`, y + "-01-01", y + "-12-31"], ["all", "Everything", "0000", "9999"]];
  openSheet(`<h2>Download receipts</h2><p class="muted" style="margin:-6px 0 12px">One zip of your receipt photos, each named with the date, place and amount.</p>
    <div class="list">${opts.map(([k, l, f, t]) => { const n = count(f, t); return `<div class="row" style="justify-content:space-between;padding:10px 14px;border-top:1px solid var(--line)"><span>${esc(l)} <span class="small muted">(${n})</span></span><button class="btn sm" data-act="rcpt-zip" data-f="${f}" data-t="${t}" data-l="${esc(k)}" ${n ? "" : "disabled"}>Download</button></div>`; }).join("")}</div>`);
}
async function downloadReceipts(from, to, label){
  if (!store.cloud){ toast("Turn on sync in Settings to use receipt photos."); return; }
  const rows = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.rcpt && t.date >= from && t.date <= to) rows.push(t); }));
  if (!rows.length) return;
  toast(`Getting ${rows.length} photo${rows.length===1?"":"s"}…`);
  const zip = new JSZip(), used = {}; let got = 0;
  for (const t of rows){
    try{
      const d = await receiptRef(t.id).get(); if (!d.exists) continue;
      const b64 = String(d.data().data).split(",")[1];
      let name = `${t.date} ${String(t.desc || "Charge").replace(/[\\/:*?"<>|]+/g, "").slice(0, 40)} $${r2(Math.abs(+t.amount)).toFixed(2)}`;
      if (used[name]) name += ` (${++used[name]})`; else used[name] = 1;
      zip.file(name + ".jpg", b64, {base64: true}); got++;
    }catch(e){}
  }
  if (!got){ toast("Couldn’t get the photos. Check your connection."); return; }
  saveBlob(`Payday receipts ${label === "pay" ? from : label === "month" ? from.slice(0, 7) : label === "year" ? from.slice(0, 4) : "all"}.zip`, await zip.generateAsync({type: "blob"}));
  closeSheet(); toast(`${got} receipt${got===1?"":"s"} saved to your Downloads.`);
}


/* ---------- review helpers: New badge, why this guess, swipe ---------- */
function isNewItem(it){
  const log = S.inbox.importLog || []; if (!log.length || !it.imp) return false;
  const newest = log[0].at, batch = new Set(log.filter(x => x.at >= newest - 120000).map(x => x.id));
  return batch.has(it.imp);
}
function whyGuess(it){
  const out = [], o = it.orig || it.desc, k = norm(o);
  if (it.desc !== o) out.push(`The bank calls it “${o}”. ${(S.rules.names || {})[k] ? "Your rename rule changed the name." : "You renamed it."}`);
  if (it.bank !== undefined && (it.bank < 0) !== (it.flow < 0)) out.push((S.rules.dir || {})[k] ? "Your direction rule flipped it." : "The bank showed it as money in, but gas stations and convenience stores only take money, so Payday flipped it to a charge.");
  if (it.bank !== undefined && Math.abs(Math.abs(it.bank) - Math.abs(it.flow)) > 0.004) out.push(`Your bill-split rule counts ${Math.round(Math.abs(it.flow) / Math.abs(it.bank) * 100)}% of ${money(Math.abs(it.bank))}.`);
  const f = it.fund, label = f === "personal" && it.flow > 0 ? "Refund" : (FUNDS[f] || {}).label || f;
  if (f === "savings" && isSavingsMove(it)) out.push(String(S.settings.selfName || "") && [it.desc, o].some(t => t.toLowerCase().includes(String(S.settings.selfName).toLowerCase())) ? `It’s a payment to your own name (${S.settings.selfName}), so it counts as moving money to savings.` : "You marked a transfer like this as Moved to savings before.");
  else if ((S.rules.map || {})[k] === f){
    let n = 0; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (norm(t.orig || t.desc) === k && t.fund === f) n++; }));
    out.push(`You’ve put “${o}” in ${label}${n ? ` ${n} time${n===1?"":"s"}` : " before"}, so Payday learned it.`);
  }
  else if (f === "paycheck") out.push("It looks like a direct deposit from payroll.");
  else if (f === "skip") out.push("It looks like a transfer or a card payment, which isn’t new spending.");
  else if (f === "gas" && GAS_RE.test(o)) out.push("The name matches a gas station.");
  else if (f === "income") out.push("Money coming into Chase checking or PayPal that isn’t a paycheck or refund is guessed as Extra income.");
  else if (f === "personal" && it.flow > 0) out.push("Money back on a card is usually a refund, which lowers Personal spending.");
  else out.push("Payday hasn’t learned anything about this place yet, so it starts with Personal. Whatever you pick, it remembers next time.");
  const c = category(it); out.push(`Category: ${c}${it.cat ? " (you set it)" : " (Payday’s guess from the name)"}.`);
  if (isNewItem(it)) out.push("It came in on your most recent pull or import.");
  return out;
}
function bindSwipe(){
  if (S.rsel || isCompact()) return;
  document.querySelectorAll("#main article.rv[data-rid]").forEach(card => {
    let x0 = 0, y0 = 0, dx = 0, on = false, locked = null;
    card.addEventListener("touchstart", e => { if (e.target.closest("button,input,select,a,summary")) return; const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; on = true; locked = null; card.style.transition = "none"; }, {passive: true});
    card.addEventListener("touchmove", e => { if (!on) return; const t = e.touches[0]; dx = t.clientX - x0; const dy = t.clientY - y0;
      if (locked === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (locked !== "x") return;
      card.style.transform = `translateX(${dx}px)`; card.style.background = dx > 0 ? "color-mix(in srgb, var(--savings) " + Math.min(40, Math.abs(dx) / 3) + "%, var(--surface))" : "color-mix(in srgb, var(--debt) " + Math.min(40, Math.abs(dx) / 3) + "%, var(--surface))"; }, {passive: true});
    card.addEventListener("touchend", () => { if (!on) return; on = false; card.style.transition = "transform .2s"; 
      const ids = card.dataset.gids ? card.dataset.gids.split(",") : [card.dataset.rid];
      if (locked === "x" && Math.abs(dx) > 110){ try{ if (navigator.vibrate) navigator.vibrate(dx > 0 ? 15 : [10, 40, 10]); }catch(_){} card.style.transform = `translateX(${dx > 0 ? 120 : -120}%)`; setTimeout(() => dx > 0 ? confirmItems(ids) : (ids.length > 1 ? denyIds(ids) : denyItem(ids[0])), 150); }
      else { card.style.transform = ""; card.style.background = ""; } });
  });
}


/* ---------- More charts ---------- */
const CHARTS = [["pay","Paycheck history"],["income","Extra income sources"],["savings","Savings over time"],["days","Days of the week"],["newplaces","New places"],["biggest","Biggest charges"],["byacct","By account"],["size","Charge size"]];
function barChart(pts, opts = {}){
  const W = 640, H = opts.h || 200, max = Math.max(1, ...pts.map(p => p[1])) * 1.12, bw = (W - 50) / Math.max(1, pts.length), y = v => H - 24 - (Math.max(0, v) / max) * (H - 40);
  const avg = pts.length ? pts.reduce((a, p) => a + p[1], 0) / pts.length : 0;
  return `<div class="tablewrap"><svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(opts.label || "Chart")}">
    ${opts.avg !== false ? `<line x1="40" x2="${W-6}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--ink)" stroke-dasharray="4 4"/><text x="36" y="${y(avg)+4}" text-anchor="end">avg</text>` : ""}
    ${pts.map((p, i) => { const x = 44 + i * bw + bw * .15; return `<rect x="${x}" y="${y(p[1])}" width="${bw*.7}" height="${Math.max(0, H - 24 - y(p[1]))}" rx="3" fill="${p[2] || "var(--personal)"}"><title>${esc(p[0])}: ${opts.fmt ? opts.fmt(p[1]) : money(p[1])}</title></rect>${pts.length <= 14 || i % Math.ceil(pts.length / 12) === 0 ? `<text x="${x + bw*.35}" y="${H-8}" text-anchor="middle">${esc(p[0])}</text>` : ""}${pts.length <= 10 ? `<text x="${x + bw*.35}" y="${y(p[1]) - 4}" text-anchor="middle">${opts.fmt ? opts.fmt(p[1]) : money0(p[1])}</text>` : ""}`; }).join("")}
  </svg></div>`;
}
function scopeRange(sc){
  const list = periodList(), cur = list[list.length - 1], t = todayIso();
  if (sc === "pay") return [cur, periodEnd(cur), `the ${short(cur)} paycheck`];
  if (sc === "month") return [t.slice(0, 7) + "-01", t.slice(0, 7) + "-31", monthName(t.slice(0, 7))];
  if (sc === "year") return [t.slice(0, 4) + "-01-01", t.slice(0, 4) + "-12-31", t.slice(0, 4)];
  return ["0000", "9999", "all time"];
}
function spendTx(from, to){ const out = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (["personal","gas","debt"].includes(t.fund) && +t.amount > 0 && t.date >= from && t.date <= to) out.push({...t, p}); })); return out; }
function viewCharts(){
  const k = S.chart || "pay", sc = S.cscope || "year";
  const scopeSeg = `<div class="seg" style="margin:0 0 12px">${[["pay","This paycheck"],["month","This month"],["year","This year"],["all","All time"]].map(([v,l]) => `<button data-act="cscope" data-v="${v}" aria-pressed="${sc===v}">${l}</button>`).join("")}</div>`;
  let body = "";
  if (k === "pay"){
    const pts = periodList().map(p => [short(p), +S.periods[p].amount || 0]);
    const vals = pts.map(p => p[1]), avg = vals.reduce((a,b) => a + b, 0) / Math.max(1, vals.length);
    const changes = []; for (let i = 1; i < pts.length; i++){ const d = pts[i][1] - pts[i-1][1]; if (Math.abs(d) >= Math.max(25, pts[i-1][1] * 0.03)) changes.push([pts[i][0], d]); }
    body = `<div class="stats"><div class="stat"><div class="v num">${money0(avg)}</div><div class="k">Average</div></div><div class="stat"><div class="v num">${money0(Math.max(...vals))}</div><div class="k">Highest</div></div><div class="stat"><div class="v num">${money0(Math.min(...vals))}</div><div class="k">Lowest</div></div></div>
      <div class="panel">${barChart(pts.map(p => [...p, "var(--savings)"]), {label: "Take-home pay"})}</div>
      ${changes.length ? `<div class="panel"><h3 style="margin-bottom:6px">Changes from the paycheck before</h3>${changes.slice(-12).reverse().map(([l, d]) => `<div class="cat" style="grid-template-columns:1fr auto"><span>${esc(l)}</span><span class="num" style="color:${d > 0 ? "var(--pos)" : "var(--neg)"}">${d > 0 ? "+" : "−"}${money(Math.abs(d))}</span></div>`).join("")}</div>` : ""}`;
  }
  else if (k === "income"){
    const [from, to, lbl] = scopeRange(sc), g = {};
    periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "income" && t.date >= from && t.date <= to){ const m = merchantOf(t); g[m] = g[m] || {n: 0, amt: 0, last: t.date}; g[m].n++; g[m].amt += +t.amount || 0; if (t.date > g[m].last) g[m].last = t.date; } }));
    const rows = Object.entries(g).sort((a,b) => b[1].amt - a[1].amt), tot = rows.reduce((a, r) => a + r[1].amt, 0);
    body = scopeSeg + `<p class="muted" style="margin:0 0 8px">${money(tot)} of extra income in ${esc(lbl)}.</p>${rows.length ? `<div class="list">${rows.map(([m, x]) => `<button class="tx" data-act="merchant" data-q="${esc(m)}" data-o=""><span class="mid"><span class="d" style="display:block">${esc(m)}</span><span class="c">${x.n} time${x.n===1?"":"s"} • last ${esc(short(x.last))}</span></span><span class="a num inc">+${money(x.amt)}</span></button>`).join("")}</div>` : `<div class="list"><div class="empty">No extra income here.</div></div>`}`;
  }
  else if (k === "savings"){
    const b = S.settings.savBal, moves = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "savings") moves.push(t); }));
    if (!b || typeof b.amount !== "number"){ body = `<div class="list"><div class="empty">Set your current savings balance in <b>Savings goals → Edit</b> first. The chart is built from it.</div></div>`; }
    else {
      const valueAt = d => r2(b.amount + moves.reduce((a, t) => a + ((t.date > b.date && t.date <= d) ? +t.amount : (t.date <= b.date && t.date > d) ? -(+t.amount) : 0), 0));
      const pts = periodList().map(p => [short(periodEnd(p)), Math.max(0, valueAt(periodEnd(p)))]).filter((x, i, a) => i >= a.length - 26);
      const W = 640, H = 220, goals = goalProgress(); let cum = 0; const lines = goals.map(g => { cum += g.target; return [g.name, cum]; });
      const max = Math.max(1, ...pts.map(p => p[1]), ...lines.map(l => l[1])) * 1.08, x = i => 44 + i * (W - 60) / Math.max(1, pts.length - 1), y = v => H - 24 - (v / max) * (H - 40);
      body = `<div class="stats"><div class="stat"><div class="v num" style="color:var(--pos)">${money0(savingsPool())}</div><div class="k">Savings now</div></div><div class="stat"><div class="v num">${money0(moves.filter(t => t.date.startsWith(todayIso().slice(0,4))).reduce((a, t) => a + +t.amount, 0))}</div><div class="k">Moved this year</div></div><div class="stat"><div class="v num">${moves.length}</div><div class="k">Transfers</div></div></div>
      <div class="panel"><div class="tablewrap"><svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Savings over time">
        ${lines.map(([n, v]) => `<line x1="40" x2="${W-6}" y1="${y(v)}" y2="${y(v)}" stroke="var(--muted)" stroke-dasharray="3 5"/><text x="${W-8}" y="${y(v)-4}" text-anchor="end">${esc(n)} ${money0(v)}</text>`).join("")}
        <polyline fill="none" stroke="var(--savings)" stroke-width="3" points="${pts.map((p, i) => `${x(i)},${y(p[1])}`).join(" ")}"/>
        ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[1])}" r="3.5" fill="var(--savings)"><title>${esc(p[0])}: ${money(p[1])}</title></circle>${i % Math.ceil(pts.length / 8) === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${H-8}" text-anchor="middle">${esc(p[0])}</text>` : ""}`).join("")}
      </svg></div><p class="small muted" style="margin:6px 0 0">Built from the balance you entered (${money(b.amount)} on ${esc(short(b.date))}) plus or minus what you marked as moved. Dashed lines are your goals, stacked in order.</p></div>`;
    }
  }
  else if (k === "days"){
    const [from, to, lbl] = scopeRange(sc), tx = spendTx(from, to), sum = [0,0,0,0,0,0,0], days = [new Set(),new Set(),new Set(),new Set(),new Set(),new Set(),new Set()];
    tx.forEach(t => { const d = toD(t.date).getDay(); sum[d] += +t.amount; days[d].add(t.date); });
    const names = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], wk = sum[0] + sum[6], wd = sum.slice(1, 6).reduce((a,b) => a + b, 0);
    const wkDays = days[0].size + days[6].size, wdDays = [1,2,3,4,5].reduce((a, i) => a + days[i].size, 0);
    body = scopeSeg + `<div class="stats"><div class="stat"><div class="v num">${money0(wd)}</div><div class="k">Weekdays</div></div><div class="stat"><div class="v num">${money0(wk)}</div><div class="k">Weekends</div></div><div class="stat"><div class="v num">${wkDays && wdDays ? Math.round((wk / wkDays) / (wd / wdDays) * 10) / 10 + "×" : "–"}</div><div class="k">Weekend vs weekday per spending day</div></div></div>
      <div class="panel">${barChart(names.map((n, i) => [n, r2(sum[i]), i === 0 || i === 6 ? "var(--gas)" : "var(--personal)"]), {label: "Spending by day of week", avg: false})}<p class="small muted" style="margin:6px 0 0">Personal, Gas and Debt in ${esc(lbl)}. Orange bars are the weekend.</p></div>`;
  }
  else if (k === "newplaces"){
    const [from, to, lbl] = scopeRange(sc), first = {};
    periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "income" || t.fund === "savings") return; const m = merchantOf(t); if (!first[m] || t.date < first[m].date) first[m] = t; }));
    const rows = Object.entries(first).filter(([, t]) => t.date >= from && t.date <= to && t.src !== "sheet").sort((a,b) => b[1].date.localeCompare(a[1].date));
    body = scopeSeg + `<p class="muted" style="margin:0 0 8px">Places you paid for the first time in ${esc(lbl)}.</p>${rows.length ? `<div class="list">${rows.map(([m, t]) => `<button class="tx" data-act="merchant" data-q="${esc(m)}" data-o=""><span class="mid"><span class="d" style="display:block">${esc(m)}</span><span class="c">First charge ${esc(short(t.date))}</span></span><span class="a num">${money(+t.amount)}</span></button>`).join("")}</div>` : `<div class="list"><div class="empty">No new places here.</div></div>`}`;
  }
  else if (k === "biggest"){
    const [from, to, lbl] = scopeRange(sc), tx = spendTx(from, to).sort((a,b) => b.amount - a.amount).slice(0, 10);
    body = scopeSeg + `<p class="muted" style="margin:0 0 8px">Top 10 charges in ${esc(lbl)}.</p>${tx.length ? `<div class="list">${tx.map((t, i) => txRow(t).replace('<span class="av"', `<span class="small muted" style="width:18px">${i+1}</span><span class="av"`)).join("")}</div>` : `<div class="list"><div class="empty">Nothing here.</div></div>`}`;
  }
  else if (k === "byacct"){
    const ps = periodList().slice(-6), srcs = {};
    ps.forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "income" || t.fund === "savings" || !t.src || t.src === "sheet" || t.src === "manual") return; srcs[t.src] = srcs[t.src] || {}; srcs[t.src][p] = (srcs[t.src][p] || 0) + +(t.bank !== undefined ? t.bank : t.amount); }));
    body = `<p class="muted" style="margin:0 0 8px">Charges as each account shows them, for your last ${ps.length} paychecks.</p>${Object.keys(srcs).length ? `<div class="panel" style="padding:0;overflow:hidden"><div class="tablewrap"><table style="width:100%;border-collapse:collapse;font-size:14px"><tr><th style="text-align:left;padding:8px 12px">Account</th>${ps.map(p => `<th style="text-align:right;padding:8px 6px" class="small muted">${esc(short(p))}</th>`).join("")}</tr>${Object.entries(srcs).map(([k2, v]) => `<tr style="border-top:1px solid var(--line)"><td style="padding:8px 12px">${esc(SOURCES[k2] || k2)}</td>${ps.map(p => `<td class="num" style="text-align:right;padding:8px 6px">${v[p] ? money0(v[p]) : "–"}</td>`).join("")}</tr>`).join("")}</table></div></div>` : `<div class="list"><div class="empty">Nothing from bank pulls or statement imports yet.</div></div>`}`;
  }
  else if (k === "size"){
    const m = {}; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund === "personal" && +t.amount > 0 && !t.oneoff){ const kk = t.date.slice(0, 7); (m[kk] = m[kk] || []).push(+t.amount); } }));
    const keys = Object.keys(m).sort().slice(-12), avgPts = keys.map(kk => [MON[+kk.slice(5)-1], r2(m[kk].reduce((a,b) => a + b, 0) / m[kk].length)]), cnt = keys.map(kk => [MON[+kk.slice(5)-1], m[kk].length, "var(--income)"]);
    body = `<div class="panel"><h3 style="margin-bottom:6px">Average Personal charge</h3>${barChart(avgPts, {label: "Average charge size"})}</div><div class="panel"><h3 style="margin-bottom:6px">Number of charges</h3>${barChart(cnt, {label: "Number of charges", fmt: v => String(v)})}<p class="small muted" style="margin:6px 0 0">More, smaller charges or fewer, bigger ones, month by month. One-offs are left out.</p></div>`;
  }
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="trends" aria-label="Back to Trends">${ICONS.left}</button>More charts</h1></div>
  <select class="input" data-act="chart-pick" style="margin-bottom:12px">${CHARTS.map(([v,l]) => `<option value="${v}" ${v===k?"selected":""}>${l}</option>`).join("")}</select>${body}`;
}

/* ---------- goal milestones ---------- */
function checkMilestones(){
  const gs = goalProgress(); if (!gs.length) return;
  const ms = S.settings.goalMilestones = S.settings.goalMilestones || {}; let hit = null;
  gs.forEach(g => { const pct = g.saved / g.target * 100; ms[g.id] = ms[g.id] || {}; [25, 50, 75, 100].forEach(m => { if (pct >= m && !ms[g.id][m]){ ms[g.id][m] = todayIso(); hit = [g.name, m]; } }); });
  if (hit){ store.save("settings", S.settings); setTimeout(() => toast(hit[1] === 100 ? `🎉 ${hit[0]} reached!` : `🎉 ${hit[0]} hit ${hit[1]}%!`), 300); }
}


/* ---------- export search results ---------- */
function exportSearch(kind){
  const rows = searchRows(); if (!rows.length) return;
  const head = ["Date","Name","Bank name","Details","Tags","Fund","Category","Account","Amount","Where"];
  const data = rows.map(r => [r.date, r.desc, r.orig || "", r.details || "", (r.tags || []).join(", "), (FUNDS[r.fund] || {}).label || r.fund || "", r.cat || "", SOURCES[r.src] || r.src || "", r2(r.amount), r.kind === "rv" ? "In Review" : `${short(r.p)} paycheck`]);
  const name = `Payday search ${S.q ? S.q.replace(/[^\w ]+/g, "").slice(0, 20) + " " : ""}${todayIso()}`;
  if (kind === "csv"){ saveFile(name + ".csv", [head, ...data].map(r => r.map(c => { c = String(c ?? ""); return /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c; }).join(",")).join("\n"), "text/csv"); toast("Saved to your Downloads."); return; }
  buildXlsx([{name: "Search", rows: [head.map(h => ({v: h, bold: true, fill: "black"})), ...data.map(r => r.map((c, i) => i === 8 ? {v: c} : c))], cols: [12, 30, 26, 26, 18, 14, 16, 18, 12, 18]}]).then(b => { saveBlob(name + ".xlsx", b); toast("Saved to your Downloads."); });
}

/* ---------- storage meter ---------- */
function storageMeter(){
  const local = (() => { try{ let n = 0; for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || "").length) * 2; } return n; }catch(e){ return 0; } })();
  const docs = readLocal(), sizes = Object.entries(docs).map(([k, v]) => [k, JSON.stringify(v).length]).sort((a,b) => b[1] - a[1]);
  const total = sizes.reduce((a, x) => a + x[1], 0), biggest = sizes[0] || ["", 0];
  const rc = periodList().reduce((a, p) => a + (S.periods[p].txns || []).filter(t => t.rcpt).length, 0);
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  const bar = (v, max, label, note) => { const pc = Math.min(100, v / max * 100); return `<div style="margin:8px 0"><div class="row small" style="justify-content:space-between"><span>${label}</span><span class="muted">${note}</span></div><div style="height:8px;border-radius:4px;background:var(--sunk);overflow:hidden"><i style="display:block;height:100%;width:${Math.max(1, pc)}%;background:${pc > 80 ? "var(--debt)" : pc > 50 ? "var(--gas)" : "var(--savings)"}"></i></div></div>`; };
  const bigName = biggest[0] === "inbox" ? "Review data" : biggest[0].startsWith("p-") ? `the ${short(biggest[0].slice(2))} paycheck` : biggest[0];
  return `<details style="margin-top:12px"><summary class="small" style="cursor:pointer;font-weight:700">Storage: ${kb(total)} of data${rc ? ` + ${rc} receipt photo${rc===1?"":"s"}` : ""}</summary>
    ${bar(local, 5 * 1048576, "On this device", `${kb(local)} of about 5 MB`)}
    ${bar(biggest[1], 1048576, "Largest single record in Firebase", `${kb(biggest[1])} of 1 MB (${esc(bigName)})`)}
    ${bar(total + rc * 100 * 1024, 1024 * 1048576, "Firebase free storage", `${kb(total + rc * 100 * 1024)} of 1 GB`)}
    <p class="small muted" style="margin:6px 0 0">Firebase keeps each record (one paycheck, Review, settings) under 1 MB, and the free plan includes 1 GB in total. Receipt photos are estimated at about 100 KB each.</p></details>`;
}

/* ---------- restore one paycheck ---------- */
let RP = null;
async function rpSheet(){
  openSheet(`<h2>Restore one paycheck</h2><p class="muted" style="margin:-6px 0 12px">Bring back a single paycheck from a backup without changing anything else.</p>
    <div class="row"><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">From a backup file<input type="file" id="rpIn" accept="*/*" style="position:absolute;width:1px;height:1px;opacity:0"></label></div>
    ${store.cloud ? `<h3 style="margin:14px 0 6px">Or a daily cloud backup</h3><div id="rp-snaps" class="small muted"><span class="spinner"></span> Loading…</div>` : ""}
    <div id="rp-list"></div>`);
  if (store.cloud){
    try{
      const all = await FB.db.collection("users").doc(store.cloud.uid).collection("snapshots").get({source: "server"});
      const list = all.docs.map(d => ({id: d.id, at: d.data().at})).sort((a,b) => b.at - a.at).slice(0, 30);
      if ($("#rp-snaps")) $("#rp-snaps").innerHTML = list.length ? `<div class="list">${list.map(x => `<button class="tx" data-act="rp-snap" data-id="${esc(x.id)}"><span class="mid">${esc(new Date(x.at).toLocaleString("en-US", {weekday:"short", month:"short", day:"numeric", hour:"numeric", minute:"2-digit"}))}</span><span class="small muted">Open</span></button>`).join("")}</div>` : "None yet.";
    }catch(e){ if ($("#rp-snaps")) $("#rp-snaps").textContent = "Couldn’t load cloud backups. Check your connection."; }
  }
}
function rpShow(docs, from){
  RP = docs;
  const ps = Object.keys(docs).filter(k => k.startsWith("p-")).map(k => docs[k]).filter(Boolean).sort((a,b) => b.date.localeCompare(a.date));
  $("#rp-list").innerHTML = `<h3 style="margin:14px 0 6px">Paychecks in ${esc(from)}</h3><div class="list">${ps.map(per => { const now = S.periods[per.date]; const same = now && JSON.stringify((now.txns || []).map(t => t.id).sort()) === JSON.stringify((per.txns || []).map(t => t.id).sort()) && now.amount === per.amount;
    return `<div class="row" style="justify-content:space-between;flex-wrap:nowrap;padding:10px 14px;border-top:1px solid var(--line)"><span>${esc(short(per.date))} to ${esc(short(addDays(per.date, 13)))}<br><span class="small muted">${money(+per.amount)} • ${(per.txns || []).length} charges${now ? ` (now ${(now.txns || []).length})` : " • not in Payday now"}${same ? " • same as now" : ""}</span></span>${same ? "" : `<button class="btn sm" data-act="rp-do" data-d="${esc(per.date)}">Restore</button>`}</div>`; }).join("")}</div>`;
}


/* ---------- customize the Paycheck screen ---------- */
const HOME_PARTS = {hero: "Personal money box", safe: "Safe to spend", split: "Paycheck split bar", funds: "Funds (Savings, Gas, Debt, Extra income)", limits: "Spending limits", goals: "Savings goals", filters: "Filter chips above Transactions", row: "Paycheck/Month switch, Plan, Starred and Report buttons"};
const HOME_DEF = ["hero","safe","split","funds","limits","goals"];
// Parts added in a later version slot in next to their usual neighbor instead of at the bottom.
function homeOrder(){
  const o = (S.settings.homeOrder || []).filter(k => HOME_DEF.includes(k));
  HOME_DEF.forEach((k, i) => { if (o.includes(k)) return; const prev = HOME_DEF.slice(0, i).reverse().find(x => o.includes(x)); o.splice(prev ? o.indexOf(prev) + 1 : 0, 0, k); });
  return o;
}
function homeHidden(k){ return !!(S.settings.homeHide || {})[k]; }
function homeStyle(){
  const sel = {hero: ".col-left > .hero", safe: ".col-left > .safe", split: ".col-left > .split", funds: ".col-left > .funds", limits: ".col-left > .limits", goals: ".col-left > .goals"};
  return `<style>.col-left{display:flex;flex-direction:column}${homeOrder().map((k, i) => `${sel[k]}{order:${i}}${homeHidden(k) ? `${sel[k]}{display:none}` : ""}`).join("")}${homeHidden("row") ? ".hs-row{display:none !important}" : ""}</style>`;
}

/* ---------- help ---------- */
const HELP = [
  ["Paycheck screen", "Shows the paycheck you’re in: Personal money left (the yellow box), how the paycheck is split, Savings, Gas, Debt and Extra income. Tap any of them to see their charges. Arrows switch paychecks. The Paycheck/Month switch shows a calendar month instead."],
  ["Adding a charge by hand", "Tap + on the Paycheck screen. Start typing a place you’ve used before and Payday fills in the usual amount, fund and category."],
  ["Review", "Everything you import or pull lands here first. Pick a fund (or keep Payday’s guess) and tap Confirm, or Deny. Swipe right to confirm or left to deny on your phone. Select lets you confirm or deny many at once. “Why this guess?” explains each pick. “New” marks charges from your latest pull."],
  ["Keyboard shortcuts (PC)", "In Review: arrow keys move, C confirm, D deny, E edit, U undo, P/G/B/S/I/F/Y/X pick a fund, Space selects. Anywhere: Ctrl+K opens Jump anywhere."],
  ["Undo and Change history", "After confirming or denying, tap Undo in the message. For anything older, Settings → Tools → Change history lists the last 60 days with an Undo for each."],
  ["Account balances", "Accounts tab → Refresh list asks each bank for a live balance (a few seconds per bank). Each account shows Current and Available and says whether it was checked live or is the copy Plaid stored, which can be hours old. Needs the v53 server update. Every refresh also rewrites the LifeBud summary with a new time."],
  ["Bank pulls (Accounts)", "Pull new charges from Chase and PayPal with one tap on the Paycheck screen, or pick any paycheck on the Accounts tab. “What the pull found” lists every charge and what happened to it."],
  ["Paste from PayPal", "Import tab → Paste text instead, or Match a statement → paste. Copy a PayPal page (Ctrl+A, Ctrl+C, or Select all on a phone) and paste it. Charges go through the usual duplicate checks and land in Review. Pending rows are skipped until they post."],
  ["Importing statements", "Import tab: drop in a CSV or PDF from Chase, PayPal or the PayPal Mastercard. Import history lets you undo an import."],
  ["Duplicates", "A charge on two accounts (like PayPal and Chase) only counts once. Check merges shows every pair Payday hid."],
  ["Card payments and reloads", "Paying a card bill or reloading PayPal isn’t spending, so it’s left out. The individual charges already count."],
  ["Savings you have to move", "Each paycheck owes savings (your % plus extra income and half of any leftover). Tap “I moved it” or mark the transfer “Moved to savings” in Review. Unmoved savings carry forward."],
  ["Leftover and overspending", "Personal overspending carries into the next paycheck. Leftover is split: half rolls forward, half goes to savings (change the % in Settings)."],
  ["Savings goals", "Under the funds: set your savings balance and goals. They fill in order, with an estimated date and milestones at 25%, 50%, 75% and 100%."],
  ["Closing out a paycheck", "When a paycheck ends, Close out shows a checklist (Review, savings, Amazon labels, statements) and a summary. Closed paychecks ask before you change them."],
  ["Match a statement", "Settings → Tools, or from Close out. Enter a statement total, or give it the statement file to check line by line. A reminder appears after the 5th of each month."],
  ["Health check", "Settings → Tools. Finds charges in the wrong paycheck, purchases filed as income, possible double entries, odd dates and big unlabeled one-offs."],
  ["Amazon", "Search → Amazon. Paste your Your Orders page (or import the order history file) and Payday links orders to charges and fills in item names."],
  ["Search and filters", "🔍 on the Paycheck screen. Filter by date, fund, account, category, tag, amount and more. Save a search as a 🔖 button. Export the results as CSV or Excel."],
  ["Tags, categories and one-offs", "Edit a charge to set a category, add tags, star it, attach a receipt photo, or mark it a one-off (left out of averages)."],
  ["Your rules", "Settings → Tools → Your rules: every rename, bill split, direction fix, savings transfer and learned category, in one place."],
  ["Merge merchant names", "Settings → Tools. Treat “TEMU.COM”, “temu” and “Temu (via PayPal)” as one place in totals."],
  ["Trends and charts", "Trends: spending per paycheck and by category. Also Compare paychecks, Category over time, Subscriptions, Year in review and More charts."],
  ["Subscriptions", "Trends → Subscriptions lists repeating charges, price changes and yearly cost. Mark one canceled and Payday warns you if it charges again."],
  ["Reports and exports", "Report on the Paycheck screen makes a one-page PDF. Settings → Tools: export like your old spreadsheet, CSV, or a zip of receipts."],
  ["Sync and backups", "Settings → Sync: sign in with Google on each device. A daily copy goes to Google Drive and to Firebase. Check my backups confirms the newest one opens. Restore one paycheck brings back just one."],
  ["Updating Payday", "Share the zip to Payday from the Claude app, or Settings → Update the app. The version is at the bottom of every page. Tap it for What’s new."],
  ["Customize", "Settings → Appearance: colors, text size, which parts of the Paycheck screen show and in what order, and which tabs are in the bottom bar."],
  ["Home-screen shortcuts", "Long-press the Payday icon on your phone for Review, Add a charge and Pull from bank. If they don’t appear, remove Payday from your home screen and install it again from Chrome."]
];
function viewHelp(){
  const q = (S.hq || "").trim().toLowerCase(), list = HELP.filter(([t, b]) => !q || (t + " " + b).toLowerCase().includes(q));
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Help</h1></div>
  <input class="input" id="hq" type="search" value="${esc(S.hq || "")}" placeholder="Search help" style="margin-bottom:12px" autocomplete="off">
  <div id="hlist">${helpList(list)}</div>`;
}
function helpList(list){ return list.length ? `<div class="list">${list.map(([t, b]) => `<details style="padding:12px 14px;border-top:1px solid var(--line)"><summary style="cursor:pointer;font-weight:700">${esc(t)}</summary><p style="margin:8px 0 0">${esc(b)}</p></details>`).join("")}</div>` : `<div class="list"><div class="empty">Nothing matches. Try another word.</div></div>`; }

/* ---------- home-screen shortcuts ---------- */
function takeShortcut(){
  const m = location.search.match(/[?&]go=(\w+)/); if (!m) return;
  history.replaceState(null, "", location.pathname + location.hash);
  const go2 = () => { if (!S.ready) return setTimeout(go2, 200);
    if (m[1] === "review") go("review");
    else if (m[1] === "add"){ go("home"); setTimeout(() => txSheet(null), 100); }
    else if (m[1] === "pull"){ go("home"); setTimeout(() => { const b = document.querySelector("[data-act=home-pull]"); if (b) b.click(); else toast("Bank pulls aren’t set up on this device yet."); }, 600); } };
  go2();
}


/* ---------- paste an activity page (PayPal, a card's page, or statement text) ---------- */
const MON_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const MON_NUM = {jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12};
const ACT_NOISE = /^(completed|pending|canceled|cancelled|denied|declined|failed|expired|voided|refunded|partially refunded|refund|reversal|transfer|credit|debit|cash ?back|rewards?|on hold|held|in progress|unclaimed|payment|payments|payment sent|payment received|money sent|money received|sent|received|purchase|card purchase|transaction|transactions|usd|details|show details|view details|hide details|fee|fees|gross|net|status|date|description|amount|type|name|activity|all|all transactions|filter|filters|search|download|print|more|show more|load more|next|previous|prev|today|yesterday|this month|last month|year|balance|total|sort|report|reports|statement|statements|summary|wallet|shop|help|log out|settings|view receipt|get help|dispute|report a problem|resolve|recent activity|transaction history|posted|authorized)$/i;
const ACT_DETAIL = /^(order|invoice|transaction|id|ref|reference|note|memo|receipt|item|quantity|qty|ship|tracking)\b/i;
const ACT_BAL = /\b(balance|available credit|credit limit|minimum payment|payment due|due date|statement closing|total|apr|interest rate|rewards?)\b/i;
const ACT_FUNDING = /(general )?(card|bank) deposit|authorization|\bhold\b|currency conversion|\bvoid\b|withdrawal|transfer to (your )?bank/i;
const ACT_IN = /\b(received|refund(ed)?|credit|cash ?back|reward|reversal|deposit|payment from|transfer from|thank you|returned)\b/i;
function actClean(t){ return String(t || "").replace(/[\u00a0\u200b]/g, " ").replace(/\s+/g, " ").replace(/^[\s•·|,:\-–—]+|[\s•·|,:\-–—]+$/g, ""); }
function activityDate(line){
  const t = todayIso(), y0 = +t.slice(0, 4);
  const mk = (y, m, d) => { if (m < 1 || m > 12 || d < 1 || d > 31) return null; if (!y){ y = y0; if (`${y}-${pad(m)}-${pad(d)}` > addDays(t, 2)) y--; } else if (y < 100) y += 2000; return `${y}-${pad(m)}-${pad(d)}`; };
  const out = (m, iso) => iso ? {iso, rest: actClean(line.replace(m[0], " "))} : null;
  let m, r;
  if ((m = line.match(new RegExp("\\b" + MON_RE + "\\.?\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?", "i"))) && (m.index === 0 || line.length <= 48) && (r = out(m, mk(m[3] ? +m[3] : 0, MON_NUM[m[1].slice(0, 3).toLowerCase()], +m[2])))) return r;
  if ((m = line.match(new RegExp("\\b(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?\\s+" + MON_RE + "\\.?(?:,?\\s+(\\d{4}))?\\b", "i"))) && (r = out(m, mk(m[3] ? +m[3] : 0, MON_NUM[m[2].slice(0, 3).toLowerCase()], +m[1])))) return r;
  if ((m = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)) && (r = out(m, mk(+m[1], +m[2], +m[3])))) return r;
  if ((m = line.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/)) && (r = out(m, mk(+m[3], +m[1], +m[2])))) return r;
  if ((m = line.match(/\b(\d{1,2})\/(\d{1,2})\b(?!\/)/)) && (m.index === 0 || line.length <= 24) && (r = out(m, mk(0, +m[1], +m[2])))) return r;
  if ((m = line.match(/\b(today|yesterday)\b/i)) && line.length <= 24) return {iso: m[1].toLowerCase() === "today" ? t : addDays(t, -1), rest: actClean(line.replace(m[0], " "))};
  return null;
}
function activityAmount(line){
  const cur = (line.match(/\b(USD|CAD|EUR|GBP|AUD|MXN|JPY)\s*$/i) || [])[1];
  const body = line.replace(/\s*\b(USD|CAD|EUR|GBP|AUD|MXN|JPY)\s*$/i, "");
  let m = body.match(/([+\-−]?)\s*(\(?)\s*\$\s*([+\-−]?)\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s*(\)?)\s*$/), signs, num, dec, paren, start;
  if (m){ signs = m[1] + m[3]; paren = !!m[2]; num = m[4]; dec = m[5] || ""; start = m.index; }
  else {
    m = body.match(/^([+\-−]?)\s*(\(?)\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})\s*(\)?)$/);
    if (!m) return null;
    signs = m[1]; paren = !!m[2]; num = m[3]; dec = m[4]; start = 0;
  }
  const amt = parseFloat(num.replace(/,/g, "") + dec);
  if (!(amt > 0)) return null;
  return {amt: r2(amt), neg: /[-−]/.test(signs) || paren, cur: (cur || "USD").toUpperCase(), rest: actClean(body.slice(0, start))};
}
function actCleanName(n){
  const me = String(S.settings.selfName || "").trim().split(/\s+/).slice(-1)[0].toLowerCase();
  if (me && n.toLowerCase().includes(me)) return n;
  return n.replace(/^(payment|money|purchase|card purchase)( sent| received)?\s+(to|from|at)\s+/i, "").trim() || n;
}
function parseActivityText(text, opts){
  opts = opts || {};
  const lines = String(text || "").replace(/\r/g, "").split(/\n|\t/).map(actClean).filter(Boolean);
  const peek = lines.slice(0, 10).map(l => l.slice(0, 140));
  let curDate = null, buf = [], hints = [];
  const rows = [], skip = {pending: 0, other: 0, currency: 0};
  const meaningful = l => /[a-z]{2}/i.test(l) && !ACT_NOISE.test(l) && l.length <= 90;
  const addParts = rest => { rest.split(/\s*[•·|]\s*/).map(actClean).filter(Boolean).forEach(p => { if (ACT_NOISE.test(p)) hints.push(p); else if (meaningful(p)) buf.push(p); else if (p.length > 1) hints.push(p); }); };
  for (let line of lines){
    const d = activityDate(line); if (d){ curDate = d.iso; line = d.rest; if (!line) continue; }
    const a = activityAmount(line);
    if (a){
      let cand = a.rest && a.rest.split(/\s*[•·|]\s*/).map(actClean).filter(meaningful)[0];
      if (!cand){ const pool = buf.filter(l => !ACT_DETAIL.test(l)); cand = pool[pool.length - 1] || buf[buf.length - 1]; }
      if (cand && curDate){
        const hint = hints.join(" ") + " " + (a.rest || "") + " " + cand;
        if (a.cur !== "USD") skip.currency++;
        else if (/\bpending\b/i.test(hint)) skip.pending++;
        else if (/\b(cancel+ed|denied|declined|failed|expired|voided)\b/i.test(hint) || ACT_FUNDING.test(hint) || ACT_BAL.test(cand)) skip.other++;
        else rows.push({date: curDate, desc: actCleanName(cand), amt: a.amt, neg: a.neg, hint});
        buf = []; hints = [];
      }
      continue;
    }
    addParts(line);
    if (buf.length > 3) buf = buf.slice(-3);
    if (hints.length > 6) hints = hints.slice(-6);
  }
  // Signs: if the page shows minus signs, read them literally. If it shows none, guess from words like "received" or "refund".
  const anyMinus = rows.some(r => r.neg);
  let items = rows.map(r => ({date: r.date, desc: r.desc, flow: anyMinus ? (r.neg ? -r.amt : r.amt) : (ACT_IN.test(r.hint) ? r.amt : -r.amt)}));
  let how = `Read ${items.length} row${items.length === 1 ? "" : "s"} from the pasted text.`;
  if (opts.card && items.length && items.filter(i => i.flow > 0).length / items.length > 0.6){ items = items.map(i => ({...i, flow: -i.flow})); how += " Charges were shown as positive numbers, so signs were flipped."; }
  if (skip.pending) how += ` ${skip.pending} pending row${skip.pending === 1 ? "" : "s"} left out until ${skip.pending === 1 ? "it posts" : "they post"}.`;
  if (skip.currency) how += ` ${skip.currency} row${skip.currency === 1 ? "" : "s"} in another currency left out.`;
  if (skip.other) how += ` ${skip.other} canceled, balance or funding row${skip.other === 1 ? "" : "s"} left out.`;
  return {items, how, peek, skip};
}
function guessPasteSrc(text){
  const t = String(text || "").slice(0, 8000).toLowerCase();
  if (/available credit|credit limit|statement balance|minimum payment due|synchrony/.test(t)) return "paypal_mc";
  if (/paypal/.test(t)) return "paypal";
  if (/chase/.test(t)) return /credit card|sapphire|freedom|amazon|credit limit/.test(t) ? "chase_amazon" : "chase_bank";
  return "paypal";
}
function pasteSheet(){
  const opts = [["auto", "Detect automatically"], ["paypal_mc", "PayPal Mastercard"], ["paypal", "PayPal activity"], ["chase_bank", "Chase checking"], ["chase_amazon", "Chase Amazon card"], ["other", "Other"]];
  openSheet(`<h2>Paste from PayPal</h2>
    <ol class="small muted" style="margin:0 0 12px;padding-left:18px;line-height:1.6">
      <li>Open the page in PayPal: your <b>Activity</b> page, or your <b>card’s own</b> activity or statement page.</li>
      <li>Select everything (<b>Ctrl+A</b>, or on a phone long-press any text and tap <b>Select all</b>) and copy it.</li>
      <li>Paste it below. Payday finds the charges and sends them through the usual steps: duplicates are caught, card payments and reloads are left out, and nothing counts until you confirm it in Review.</li>
    </ol>
    <p class="small muted" style="margin:0 0 10px">Heads up: PayPal’s general Activity page only lists card purchases that went <i>through PayPal</i>. Purchases where you tapped or typed the card directly are on the card’s own page or statement.</p>
    <label class="field"><span>Which account is this?</span><select class="input" id="pasteSrc">${opts.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
    <textarea class="input" id="pasteText" placeholder="Paste the page text here" style="min-height:170px;font-family:var(--body);font-size:14px"></textarea>
    <div id="paste-out"></div>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="paste-read">Read it</button></div>`);
}
function pasteRead(){
  const text = $("#pasteText").value, pick = $("#pasteSrc").value;
  if (!text.trim()){ toast("Paste the page text first."); return; }
  const src = pick === "auto" ? guessPasteSrc(text) : pick;
  const res = parseActivityText(text, {card: CARD_SRC.includes(src)});
  if (!res.items.length){
    $("#paste-out").innerHTML = `<div class="notice" style="margin-top:10px;color:var(--neg)">I couldn’t find any charges in that text.</div>` +
      `<div class="panel" style="margin:8px 0 0"><div class="small muted">This is what Payday saw at the top. If it looks like the right page, send me a screenshot and I’ll teach it this layout.</div><pre style="white-space:pre-wrap;font-size:12px;margin:8px 0 0;overflow-x:auto">${esc(res.peek.join("\n"))}</pre></div>`;
    return;
  }
  const dates = res.items.map(i => i.date).sort();
  const r = {id: uid(), name: "Pasted text", state: "ready", flip: false, items: res.items, src, how: res.how + ` Account guessed as ${SOURCES[src]}. Change it below if that’s wrong.`, range: [dates[0], dates[dates.length - 1]]};
  S.imports.unshift(r); closeSheet(); S.view = "import"; render(); window.scrollTo(0, 0);
  toast(`Read ${res.items.length} charge${res.items.length === 1 ? "" : "s"}. Check them, then tap Send to Review.`);
}

/* ---------- savings goals ---------- */
// Your savings fill your goals in order: the first goal fills up, then the next one starts.
function goalsList(){ return (S.settings.goals || []).filter(g => g && g.name && +g.target > 0); }
function savingsMovedSince(date){
  let t = 0;
  for (const p of periodList()) for (const x of (S.periods[p].txns || [])) if (x.fund === "savings" && (!date || x.date > date)) t += +x.amount || 0;
  return r2(t);
}
function savingsPool(){
  const b = S.settings.savBal;
  if (b && typeof b.amount === "number") return r2(b.amount + savingsMovedSince(b.date));
  const start = savingsStart(); let t = 0;
  for (const p of periodList()) if (start && p >= start) t += calc(p).savingsMoved;
  return r2(t);
}
function savingsPace(){
  // Average moved per paycheck over your last 4 tracked paychecks; until there's history, what each paycheck owes.
  const start = savingsStart(), per = periodList().filter(p => start && p >= start);
  const done = per.slice(0, -1).slice(-4).map(p => calc(p).savingsMoved).filter(v => v > 0);
  if (done.length) return {amt: r2(done.reduce((a,b) => a + b, 0) / done.length), from: "moved"};
  const last = per[per.length - 1] || periodList().slice(-1)[0];
  return {amt: last ? r2(calc(last).savings) : 0, from: "planned"};
}
function goalProgress(){
  let pool = savingsPool(), need = 0;
  const pace = savingsPace();
  return goalsList().map(g => {
    const target = +g.target, saved = Math.max(0, Math.min(target, pool)); pool = r2(pool - saved);
    need = r2(need + target - saved);
    let eta = null;
    if (saved < target && pace.amt > 0){ const paychecks = Math.ceil(need / pace.amt); const d = toD(todayIso()); d.setDate(d.getDate() + paychecks * 14); eta = d; }
    return {...g, target, saved: r2(saved), eta, pace};
  });
}
function goalsCard(){
  checkMilestones();
  const gs = goalProgress();
  if (!gs.length) return `<div class="goals"><div class="row" style="justify-content:space-between"><div><b>Savings goals</b><div class="small muted">Set a target and see when you’ll reach it.</div></div><button class="btn ghost sm" data-act="goals-edit">Add a goal</button></div></div>`;
  return `<div class="goals"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b>Savings goals</b><button class="btn ghost sm" data-act="goals-edit" style="min-height:32px;padding:4px 12px">Edit</button></div>
    ${gs.map(g => { const pct = Math.min(100, g.saved / g.target * 100), done = g.saved >= g.target - 0.004;
      return `<div class="goal"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b style="min-width:0;overflow-wrap:anywhere">${esc(g.name)}</b><span class="num small"><b>${money0(g.saved)}</b> of ${money0(g.target)}</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        ${(() => { const m = (S.settings.goalMilestones || {})[g.id] || {}; const ks = [25,50,75,100].filter(x => m[x]); return ks.length ? `<div class="small" style="margin-bottom:2px">${ks.map(x => `🏅 ${x}% <span class="muted">${esc(short(m[x]))}</span>`).join(" ")}</div>` : ""; })()}
        <div class="small muted">${done ? "Reached. New savings go to the next goal." : g.eta ? `About ${esc(g.eta.toLocaleDateString("en-US", {month:"short", year:"numeric"}))} at ${money0(g.pace.amt)} per paycheck` : "Starts filling when you move money to savings"}${!done && g.eta && g.pace.from === "planned" ? " (what each paycheck owes)" : ""}</div></div>`; }).join("")}
  </div>`;
}
function goalsSheet(){
  const gs = (S.settings.goals || []).length ? S.settings.goals : [{id: uid(), name: "", target: ""}];
  const row = (g, i) => `<div class="goal-row" data-gid="${esc(g.id)}" style="display:grid;grid-template-columns:1fr 120px auto;gap:8px;align-items:center;margin-bottom:8px">
      <input class="input" data-g="name" value="${esc(g.name || "")}" placeholder="Goal, e.g. Emergency fund" aria-label="Goal name">
      <input class="input num" data-g="target" inputmode="decimal" value="${g.target || ""}" placeholder="$ target" aria-label="Target amount">
      <span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="iconbtn" data-gmove="-1" aria-label="Move up" ${i===0?"disabled":""} style="width:34px;height:34px">↑</button><button type="button" class="iconbtn" data-gdel aria-label="Remove goal" style="width:34px;height:34px">✕</button></span>
    </div>`;
  openSheet(`<h2>Savings goals</h2>
    <label class="field"><span>What’s in your savings right now?</span><input class="input num" id="g-bal" inputmode="decimal" value="${savingsPool().toFixed(2)}"><small>Your PayPal Savings balance. After this, everything you mark as moved to savings is added on top. Update it any time, like after interest or a withdrawal.</small></label>
    <div class="field"><span>Goals, filled in this order</span><div id="g-rows">${gs.map(row).join("")}</div>
      <button type="button" class="btn ghost sm" data-gadd>Add another goal</button></div>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="goals-save">Save</button></div>`);
}
function whatsNewSheet(){
  openSheet(`<h2>What’s new</h2><p class="muted" style="margin:-6px 0 12px">You’re on <b style="color:var(--ink)">${verLabel()}</b>, from ${esc(short(APP_DATE))}.</p>
    <div class="list">${CHANGES.map(([v, d, note]) => `<div style="padding:12px 14px;border-top:1px solid var(--line)"><b>v${v}</b> <span class="small muted">${esc(short(d))}</span><div class="small" style="margin-top:2px">${esc(note)}</div></div>`).join("")}</div>`);
}
/* ---------- actions ---------- */
function findTx(id){ for (const p of periodList()){ const t = (S.periods[p].txns||[]).find(x => x.id === id); if (t) return {p, t}; } return null; }
function savePeriod(p){ return store.save("p-" + p, S.periods[p]); }
function saveInbox(){ if (S.inbox.seen.length > 4000) S.inbox.seen = S.inbox.seen.slice(-4000); return store.save("inbox", S.inbox); }
function isSavingsMove(it){
  const texts = [it.desc, it.orig].filter(Boolean), me = String(S.settings.selfName || "").trim().toLowerCase();
  if (me && texts.some(t => /(payment|transfer|money sent|sent|send) to /i.test(t) && t.toLowerCase().includes(me))) return true;
  if (texts.some(t => (S.rules.save || {})[savingsKey(t)])) return true;
  return texts.some(t => /(to|into) .*savings|savings (deposit|transfer)|transfer to savings/i.test(t));
}
const savingsKey = d => normFull(String(d || "").replace(/\(via paypal\)/i, ""));
const GENERIC_XFER = /paypal inst xfer|paypal transfer|^paypal\b|ppd id|web id/i;
const normFull = d => String(d || "").toLowerCase().replace(/[^a-z0-9@. ]/g, " ").replace(/\s+/g, " ").trim();
function learn(it){
  const full = normFull(it.orig || it.desc);
  S.rules.save = S.rules.save || {};
  // Remember the readable name (e.g. "Payment to …"), not Chase's generic PayPal text that every PayPal purchase shares.
  const sk = [it.desc, it.orig].filter(t => t && !GENERIC_XFER.test(t)).map(savingsKey)[0];
  if (it.fund === "savings"){ if (sk && !S.rules.save[sk]){ S.rules.save[sk] = true; S.rules._dirty = true; } return; }
  if (sk && S.rules.save[sk]){ delete S.rules.save[sk]; S.rules._dirty = true; }
  const k = norm(it.orig || it.desc); if (!k || it.fund === "paycheck") return; if (S.rules.map[k] !== it.fund){ S.rules.map[k] = it.fund; S.rules._dirty = true; } }
function saveRules(){ if (S.rules._dirty){ delete S.rules._dirty; store.save("rules", S.rules); } }
function txFromItem(it){ const t = {id: uid(), date: it.date, desc: it.desc, fund: it.fund, amount: it.fund === "income" ? r2(it.flow) : r2(-it.flow), src: it.src}; if (it.details) t.details = it.details; if (it.amz) t.amz = it.amz; if (it.cat) t.cat = it.cat; if (it.tags && it.tags.length) t.tags = it.tags.slice(); if (it.bank !== undefined && Math.abs(Math.abs(it.bank) - Math.abs(it.flow)) > 0.004) t.bank = r2(Math.abs(it.bank)); return t; }

const busyIds = new Set();
async function confirmItems(ids){
  const items = S.inbox.items.filter(i => ids.includes(i.id) && i.status === "pending" && !busyIds.has(i.id));
  if (!items.length) return;
  const closedTargets = [...new Set(items.filter(i => i.fund !== "skip" && i.fund !== "paycheck").map(i => periodFor(i.date)).filter(p => isClosed(p)))];
  if (closedTargets.length && !S.closedOk){ closedGuard(closedTargets[0], {type: "confirm", ids: items.map(i => i.id)}); return; }
  items.forEach(i => busyIds.add(i.id));
  const snap = snapUndo();
  try{ await confirmItemsRun(items, snap); } finally { items.forEach(i => busyIds.delete(i.id)); }
}
async function confirmItemsRun(items, snap){
  const touched = new Set(); let made = 0, skipped = 0, pays = 0; const added = [], createdPays = [];
  // check everything can land BEFORE changing anything, so a failure can't leave half the batch added
  const newPayDates = items.filter(i => i.fund === "paycheck").map(i => i.date);
  const hasHome = periodList().length > 0 || newPayDates.length > 0;
  if (!hasHome && items.some(i => i.fund !== "paycheck" && i.fund !== "skip")){ toast("Add a paycheck first so charges have somewhere to go."); return; }
  // paychecks first so later charges land in them
  const matchedPays = [];
  items.filter(i => i.fund === "paycheck").sort((a,b)=>a.date.localeCompare(b.date)).forEach(it => {
    // A deposit a day or two off the paycheck you already have is the SAME paycheck (paid early/late), not a new one.
    const near = S.periods[it.date] ? null : nearPaycheck(it.date);
    if (near){ S.periods[near].amount = r2(it.flow); touched.add(near); matchedPays.push([it.date, near]); pays++; return; }
    if (!S.periods[it.date]){
      const usual = usualFor(it.date);
      S.periods[it.date] = {kind:"period", date: it.date, amount: r2(it.flow), txns: []}; if (usual) S.periods[it.date].usual = usual; createdPays.push(it.date);
    }
    else S.periods[it.date].amount = r2(it.flow);
    touched.add(it.date); pays++;
  });
  for (const it of items){
    learn(it);
    if (it.fund === "paycheck") continue;
    if (it.fund === "skip"){ skipped++; continue; }
    const p = periodFor(it.date);
    if (!p){ toast("Add a paycheck first so charges have somewhere to go."); return; }
    const tNew = txFromItem(it); (S.periods[p].txns = S.periods[p].txns || []).push(tNew); added.push({p, id: tNew.id}); touched.add(p); made++;
  }
  S.inbox.items = S.inbox.items.filter(i => !items.includes(i));
  render();
  const saves = [saveInbox(), ...[...touched].map(savePeriod)];
  saveRules();
  await Promise.all(saves);
  const started = pays - matchedPays.length;
  const msg = [made && `${made} added`, started > 0 && `${started} paycheck${started>1?"s":""} started`, matchedPays.length && `${matchedPays.map(([d, n]) => `${short(d)} deposit matched to the ${short(n)} paycheck`).join(", ")}`, skipped && `${skipped} skipped`].filter(Boolean).join(", ") + ".";
  const hid = logHist({kind: "confirm", text: `Confirmed ${items.length === 1 ? "“" + items[0].desc + "” (" + money(Math.abs(items[0].flow)) + ")" : items.length + " charges"}${skipped ? `, ${skipped} skipped` : ""}`, items, added, createdPays});
  toastUndo(msg, snap, hid);
}
function logHist(e){
  S.hist = S.hist || {entries:[]};
  const cutoff = Date.now() - 60 * 864e5;
  const entry = {id: uid(), at: Date.now(), dev: deviceId(), devName: deviceName(), ...clone(e)};
  S.hist.entries = [entry, ...S.hist.entries.filter(x => x.at > cutoff)].slice(0, 150);
  S.hist.kind = "history"; store.save("history", S.hist);
  return entry.id;
}
function bulkEditTx(apply, label){
  const p = periodList()[S.pIdx], per = S.periods[p]; if (!per || !S.sel || !S.sel.size) return;
  const list = (per.txns || []).filter(t => S.sel.has(t.id)); if (!list.length) return;
  const edits = list.map(t => ({before: {p, t: clone(t), id: t.id}}));
  const touched = new Set([p]);
  list.forEach(t => { const dest = apply(t); if (dest && dest !== p){ per.txns = per.txns.filter(x => x.id !== t.id); (S.periods[dest].txns = S.periods[dest].txns || []).push(t); touched.add(dest); } });
  edits.forEach((e, i) => { e.afterP = list[i].pinP || p; });
  logHist({kind: "edits", text: `${label} for ${list.length} charge${list.length===1?"":"s"}`, edits});
  S.sel = null; render(); touched.forEach(q => savePeriod(q)); toast(`${label} for ${list.length}.`);
}
async function undoHist(hid){
  const e = (S.hist.entries || []).find(x => x.id === hid); if (!e || e.undone) return;
  const touched = new Set(); let inbox = false, n = 0;
  const removeTx = (p, id) => { for (const q of [...new Set([p, ...periodList()])].filter(q => S.periods[q])){ const per = S.periods[q]; const before = (per.txns || []).length; per.txns = (per.txns || []).filter(t => t.id !== id); if (per.txns.length !== before){ touched.add(q); n++; return true; } } return false; };
  const addTx = (p, t) => { const q = S.periods[p] ? p : periodFor(t.date); if (!q) return; if ((S.periods[q].txns || []).some(x => x.id === t.id)) return; (S.periods[q].txns = S.periods[q].txns || []).push(clone(t)); touched.add(q); n++; };
  const backToReview = items => items.forEach(it => { if (!S.inbox.items.some(x => x.id === it.id)){ const c = {...clone(it), status: "pending"}; delete c.deniedAt; S.inbox.items.push(c); inbox = true; n++; } S.inbox.denied = (S.inbox.denied || []).filter(d => d.id !== it.id); });
  if (e.kind === "confirm"){ (e.added || []).forEach(a => removeTx(a.p, a.id)); backToReview(e.items || []); }
  else if (e.kind === "deny") backToReview(e.items || []);
  else if (e.kind === "add") removeTx(e.p, e.tid);
  else if (e.kind === "edit"){ removeTx(e.afterP, e.before.id); addTx(e.before.p, e.before.t); }
  else if (e.kind === "delete") (e.list || []).forEach(x => addTx(x.p, x.t));
  else if (e.kind === "note"){ if (/^Closed out the /.test(e.text)){ const per = periodList().find(p => e.text.includes(short(p))); if (per && S.periods[per].closed){ delete S.periods[per].closed; touched.add(per); n++; } } }
  else if (e.kind === "edits") (e.edits || []).forEach(x => { removeTx(x.afterP, x.before.id); addTx(x.before.p, x.before.t); });
  for (const d of (e.createdPays || [])) if (S.periods[d] && !(S.periods[d].txns || []).length){ delete S.periods[d]; touched.delete(d); store.remove("p-" + d); }
  e.undone = true; store.save("history", S.hist);
  S.pIdx = null; render(); await Promise.all([...[...touched].map(savePeriod), inbox ? saveInbox() : null]);
  toast(n ? "Undone." : "Nothing left to undo. It was already changed back.");
}
function viewHistory(){
  const es = (S.hist && S.hist.entries) || [];
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="settings" aria-label="Back to Settings">${ICONS.left}</button>Change history</h1></div>
  <p class="muted" style="margin:0 0 12px">What you confirmed, denied, added, edited or deleted in the last 60 days. Undo puts that one change back.</p>
  ${es.length ? `<div class="list">${es.map(e => `<div class="tx" style="cursor:default;align-items:flex-start"><span class="mid"><span class="d" style="display:block;white-space:normal">${esc(e.text)}</span><span class="c">${esc(new Date(e.at).toLocaleString("en-US", {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"}))}</span></span>${e.undone ? `<span class="small muted">Undone</span>` : `<button class="btn ghost sm" data-act="hist-undo" data-id="${esc(e.id)}">Undo</button>`}</div>`).join("")}</div>` : `<div class="list"><div class="empty">Nothing yet. Changes show up here as you make them.</div></div>`}`;
}
let UNDO = null, undoT;
function snapUndo(){ return {inbox: clone(S.inbox), rules: clone(S.rules), periods: clone(S.periods)}; }
function toastUndo(msg, snap, hid){
  UNDO = snap; if (snap) snap.hid = hid; clearTimeout(toastT); clearTimeout(undoT);
  $("#toastRoot").innerHTML = `<div class="toast" role="status" style="display:flex;align-items:center;gap:14px">${esc(msg)}<button class="btn sm" data-act="undo" style="background:var(--personal);color:var(--on-personal);min-height:34px">Undo</button></div>`;
  undoT = setTimeout(() => { UNDO = null; $("#toastRoot").innerHTML = ""; }, 8000);
}
async function doUndo(){
  const u = UNDO; UNDO = null; clearTimeout(undoT); $("#toastRoot").innerHTML = ""; if (!u) return;
  const he = u.hid && (S.hist.entries || []).find(x => x.id === u.hid); if (he){ he.undone = true; store.save("history", S.hist); }
  const saves = [];
  for (const p of Object.keys(S.periods)) if (!u.periods[p]){ delete S.periods[p]; saves.push(store.remove("p-" + p)); }
  for (const [p, body] of Object.entries(u.periods)) if (JSON.stringify(body) !== JSON.stringify(S.periods[p])){ S.periods[p] = body; saves.push(savePeriod(p)); }
  S.inbox = u.inbox; saves.push(saveInbox());
  if (JSON.stringify(u.rules) !== JSON.stringify(S.rules)){ S.rules = u.rules; saves.push(store.save("rules", S.rules)); }
  S.pIdx = null; render(); await Promise.all(saves); toast("Undone.");
}
// Denied charges from the current paycheck are kept so they can be restored.
function deniedNow(){
  const latest = periodList().slice(-1)[0];
  return (S.inbox.denied || []).filter(d => latest && d.date >= latest);
}
function denyIds(ids, msg){
  const set = new Set(ids); if (!set.size) return;
  const snap = snapUndo(), latest = periodList().slice(-1)[0];
  const gone = S.inbox.items.filter(i => set.has(i.id));
  S.inbox.items = S.inbox.items.filter(i => !set.has(i.id));
  S.inbox.denied = [...deniedNow(), ...gone.filter(i => latest && i.date >= latest).map(i => ({...i, deniedAt: Date.now()}))].slice(-300);
  if (S.rsel) gone.forEach(i => S.rsel.delete(i.id));
  const hid = gone.length ? logHist({kind: "deny", text: `Denied ${gone.length === 1 ? "“" + gone[0].desc + "” (" + money(Math.abs(gone[0].flow)) + ")" : gone.length + " charges"}`, items: gone}) : null;
  render(); saveInbox(); toastUndo(msg || (gone.length === 1 ? "Denied." : `${gone.length} denied.`), snap, hid);
}
function denyItem(id){ denyIds([id], "Denied."); }
function merchantOf(t){
  const mm = S.settings.merchantMerge || {}, d = String(t.desc || "").trim();
  return mm[d.toLowerCase()] || mm[String(t.orig || "").trim().toLowerCase()] || d.replace(/\s*\(via paypal\)$/i, "") || "Other";
}
function merchantSheet(desc, orig){
  const k1 = norm(orig || desc), k2 = norm(desc), mo = merchantOf({desc, orig});
  const match = t => { if (merchantOf(t) === mo) return true; const a = norm(t.orig || t.desc), b = norm(t.desc); return (k1 && (a === k1 || b === k1)) || (k2 && (a === k2 || b === k2)); };
  const rows = []; periodList().forEach(p => (S.periods[p].txns || []).forEach(t => { if (t.fund !== "income" && t.fund !== "savings" && match(t)) rows.push({...t, p}); }));
  rows.sort((a,b) => b.date.localeCompare(a.date));
  const year = todayIso().slice(0, 4), yr = rows.filter(r => r.date.startsWith(year)).reduce((a, r) => a + (+r.amount || 0), 0), all = rows.reduce((a, r) => a + (+r.amount || 0), 0);
  const byP = {}; rows.forEach(r => { byP[r.p] = (byP[r.p] || 0) + (+r.amount || 0); });
  const pend = S.inbox.items.filter(i => i.status === "pending" && match(i)).length;
  openSheet(`<h2>${esc(desc)}</h2>
    <div class="stats" style="margin:4px 0 12px"><div class="stat"><div class="v num">${money0(yr)}</div><div class="k">This year</div></div><div class="stat"><div class="v num">${rows.length}</div><div class="k">Charges</div></div><div class="stat"><div class="v num">${money0(rows.length ? all / Object.keys(byP).length : 0)}</div><div class="k">Per paycheck, avg</div></div></div>
    ${pend ? `<p class="small muted" style="margin:0 0 8px">Plus ${pend} waiting in Review.</p>` : ""}
    ${Object.keys(byP).length ? `<h3 style="margin:6px 0">By paycheck</h3><div class="list">${Object.keys(byP).sort().reverse().map(p => `<div class="tx" style="cursor:default"><span class="mid">${esc(short(p))} to ${esc(short(periodEnd(p)))}</span><span class="a num">${money(byP[p])}</span></div>`).join("")}</div>` : ""}
    <h3 style="margin:14px 0 6px">Note on this place</h3>
    <textarea class="input" id="mnote" data-m="${esc(mo)}" placeholder="e.g. policy number, renewal month, where returns go" style="min-height:64px;font-family:var(--body);font-size:15px">${esc((S.settings.merchantNotes || {})[mo] || "")}</textarea>
    <div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost sm" data-act="mnote-save">Save note</button></div>
    <h3 style="margin:14px 0 6px">Every charge</h3>
    ${rows.length ? `<div class="list">${rows.slice(0, 100).map(txRow).join("")}</div>` : `<p class="muted">None confirmed yet.</p>`}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-act="close">Close</button></div>`);
}
function logMerge(hidden, kept){
  S.inbox.merges = [{at: Date.now(), hid: hidden.id, hidden: {desc: hidden.desc, date: hidden.date, flow: hidden.flow, src: hidden.src, orig: hidden.orig || hidden.desc}, kept}, ...(S.inbox.merges || [])].slice(0, 200);
}
function viewMerges(){
  const ms = S.inbox.merges || [];
  return `<div class="topbar"><h1 style="display:flex;align-items:center;gap:12px"><button class="iconbtn" data-tab="review" aria-label="Back to Review">${ICONS.left}</button>Check merges</h1></div>
  <p class="muted" style="margin:0 0 12px">Each time Payday hid a charge as a duplicate of another one. If a pair looks wrong, bring the hidden one back to Review.</p>
  ${ms.length ? `<div class="list">${ms.map((m, i) => { const still = S.inbox.items.find(x => x.id === m.hid && x.status === "dup");
    return `<div style="padding:12px 14px;border-top:1px solid var(--line)">
      <div class="small muted">${esc(new Date(m.at).toLocaleDateString("en-US", {month:"short", day:"numeric"}))}: hid</div>
      <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b style="min-width:0;overflow-wrap:anywhere">${esc(m.hidden.desc)}</b><span class="num">${money(Math.abs(m.hidden.flow))}</span></div>
      <div class="small muted">${esc(short(m.hidden.date))} • ${esc(SOURCES[m.hidden.src] || m.hidden.src)}</div>
      <div class="small" style="margin:6px 0 2px">as the same charge as</div>
      <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b style="min-width:0;overflow-wrap:anywhere">${esc(m.kept.desc)}</b><span class="num">${money(m.kept.amount)}</span></div>
      <div class="small muted">${esc(short(m.kept.date))} • ${esc(SOURCES[m.kept.src] || m.kept.src || "")}, ${esc(m.kept.where)}</div>
      <div class="row" style="margin-top:8px">${still ? `<button class="btn sm" data-act="undup" data-id="${esc(m.hid)}">Not a duplicate, send to Review</button>` : `<button class="btn ghost sm" data-act="merge-revive" data-i="${i}">Wrong pair? Bring it back to Review</button>`}</div>
    </div>`; }).join("")}</div>` : `<div class="list"><div class="empty">No merges yet.</div></div>`}`;
}
function restoreDenied(id){
  const d = (S.inbox.denied || []).find(x => x.id === id); if (!d) return;
  S.inbox.denied = S.inbox.denied.filter(x => x.id !== id);
  const it = {...d, status: "pending"}; delete it.deniedAt;
  S.inbox.items.push(it); render(); saveInbox(); toast("Back in Review.");
}

/* ---------- import parsing ---------- */
function parseCSV(text){
  text = text.replace(/^\uFEFF/, "");
  const rows = []; let row = [], cell = "", q = false;
  for (let i=0; i<text.length; i++){
    const ch = text[i];
    if (q){ if (ch === '"'){ if (text[i+1] === '"'){ cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ","){ row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r"){ if (ch === "\r" && text[i+1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length){ row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ""));
}
function parseDate(s){
  s = String(s||"").trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if ((m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/))){ let y = +m[3]; if (y < 100) y += 2000; return `${y}-${pad(m[1])}-${pad(m[2])}`; }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})$/))){
    const now = new Date(); let y = now.getFullYear(); const d = `${y}-${pad(m[1])}-${pad(m[2])}`;
    return d > addDays(todayIso(), 5) ? `${y-1}-${pad(m[1])}-${pad(m[2])}` : d;
  }
  const t = Date.parse(s); if (!isNaN(t)){ const d = new Date(t); if (d.getFullYear() > 2000) return iso(d); }
  return null;
}
function parseAmt(s){
  s = String(s||"").trim(); if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s) || /[-−]/.test(s);
  const v = parseFloat(s.replace(/[^0-9.]/g,""));
  return isNaN(v) ? NaN : (neg ? -v : v);
}
function readTabular(rows, chosen, fileName){
  let hi = rows.findIndex((r,i) => i < 20 && r.filter(c=>c.trim()).length >= 3 && r.some(c => /date/i.test(c)));
  if (hi < 0) throw new Error("Couldn’t find a header row with a date column in this file.");
  const H = rows[hi].map(h => h.trim().toLowerCase()), data = rows.slice(hi+1);
  const sig = hash(H.join("|"));
  const col = re => H.findIndex(h => re.test(h));
  const has = (...ns) => ns.every(n => H.includes(n));
  let fmt = "generic";
  if (has("transaction date","post date","description","amount") && (H.includes("type") || H.includes("category"))) fmt = "chase_card";
  else if (has("details","posting date","description","amount")) fmt = "chase_bank";
  else if (H.includes("gross") && H.includes("name")) fmt = "paypal";
  const items = []; let how = "", ambiguous = false;
  if (fmt === "chase_card" || fmt === "chase_bank"){
    const cd = col(fmt === "chase_card" ? /^transaction date$/ : /^posting date$/), cs = col(/^description$/), ca = col(/^amount$/), ct = col(/^type$/);
    data.forEach(r => { const d = parseDate(r[cd]), a = parseAmt(r[ca]); if (d && !isNaN(a) && a !== 0) items.push({date:d, desc:r[cs].trim().replace(/\s+/g," "), flow:a, pay: fmt === "chase_card" && ct >= 0 && /payment/i.test(r[ct] || "")}); });
    how = fmt === "chase_card" ? "Read as a Chase credit card export." : "Read as a Chase checking export.";
  } else if (fmt === "paypal"){
    const cd = col(/^date$/), cn = col(/^name$/), ct = col(/^type$/), cst = col(/^status$/), cg = col(/^gross$/), cc = col(/^currency$/);
    const SKIP = /deposit|withdraw|transfer|authorization|hold|currency conversion|void|reversal of general account hold|bank deposit|card deposit/i;
    data.forEach(r => {
      const type = r[ct] || "", status = r[cst] || "";
      if (SKIP.test(type) || /denied|canceled|cancelled|failed|removed/i.test(status)) return;
      if (cc >= 0 && r[cc] && r[cc].trim() !== "USD") return;
      const d = parseDate(r[cd]), a = parseAmt(r[cg]);
      if (d && !isNaN(a) && a !== 0) items.push({date:d, desc:(r[cn]||type).trim() || type, flow:a});
    });
    how = "Read as PayPal activity. Card funding and bank transfer rows were left out.";
  } else {
    const cd = (() => { const a = col(/trans.*date|^date$/); return a >= 0 ? a : col(/date/); })();
    let cs = col(/desc|merchant|payee|^name$|memo|details/); if (cs < 0) cs = H.findIndex((h,i) => i !== cd && h);
    const ca = col(/^amount|amount$|^amt/), cdeb = col(/debit|withdraw|charge/), ccred = col(/credit|deposit|payment/);
    data.forEach(r => {
      const d = parseDate(r[cd]); if (!d) return;
      let a;
      if (ca >= 0) a = parseAmt(r[ca]);
      else if (cdeb >= 0 || ccred >= 0) a = (parseAmt(r[ccred]) || 0) - (parseAmt(r[cdeb]) || 0);
      if (isNaN(a) || a === 0) return;
      items.push({date:d, desc:String(r[cs]||"").trim().replace(/\s+/g," ") || "Untitled", flow:a});
    });
    if (ca >= 0){
      const pos = items.filter(i => i.flow > 0).length;
      if (items.length && pos / items.length > 0.6 && chosen !== "chase_bank"){ items.forEach(i => i.flow = -i.flow); how = "Charges were listed as positive numbers, so signs were flipped."; ambiguous = true; }
    }
  }
  let src = chosen;
  const known = (S.settings.formats || {})[sig];
  if (chosen === "auto" && known) src = known; else
  if (chosen === "auto") src = fmt === "chase_card" ? "chase_amazon" : fmt === "chase_bank" ? "chase_bank" : fmt === "paypal" ? "paypal" : (/paypal|synchrony|mastercard|syncb/i.test(fileName) ? "paypal_mc" : "other");
  return {items, how, src, ambiguous, sig};
}
async function pdfLines(file){
  if (!window.pdfjsLib) throw new Error("The PDF reader didn’t load. Check your connection and reload.");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js";
  const doc = await pdfjsLib.getDocument({data: await file.arrayBuffer()}).promise;
  const lines = [];
  for (let n=1; n<=doc.numPages; n++){
    const tc = await (await doc.getPage(n)).getTextContent();
    const rows = {};
    tc.items.forEach(it => { if (!it.str.trim()) return; const y = Math.round(it.transform[5]/2); (rows[y] = rows[y] || []).push(it); });
    Object.keys(rows).map(Number).sort((a,b)=>b-a).forEach(y => lines.push(rows[y].sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str.trim()).join(" ")));
  }
  return lines;
}
const AI_PROMPT = (label, body) => `Extract every individual transaction from this ${label} statement. Today is ${todayIso()}.
Return ONLY a JSON object, no other text: {"transactions":[{"date":"YYYY-MM-DD","description":"merchant or description","amount":-12.34}]}
Sign rules: amount is NEGATIVE for money leaving the account (purchases, fees, withdrawals, interest) and POSITIVE for money coming in (refunds, credits, deposits, payments made to a credit card).
Skip balances, totals, summaries, minimum payment info and rate tables. If a year is missing, infer it from the statement period. Keep descriptions short and readable.
${body}`;
function cleanAI(res){
  const arr = Array.isArray(res) ? res : (res && res.transactions) || [];
  return arr.map(t => ({date: parseDate(t.date), desc: String(t.description||t.desc||"").trim() || "Untitled", flow: r2(+t.amount)})).filter(t => t.date && t.flow && !isNaN(t.flow));
}
function regexFromLines(lines){
  const out = [], re = /^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s+(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s+)?(.+?)\s+(-?\(?\$?-?[\d,]+\.\d{2}\)?)$/;
  lines.forEach(l => { const m = l.match(re); if (m){ const d = parseDate(m[1]), a = parseAmt(m[3]); if (d && !isNaN(a) && a) out.push({date:d, desc:m[2].replace(/\s+/g," "), flow:-a}); } });
  return out;
}
async function handleFiles(files){
  for (const file of files){
    const r = {id: uid(), name: file.name, state:"parsing", msg:"Reading…", flip:false, items:[], src:S.importSource};
    S.imports.unshift(r); render();
    try{
      const label = SOURCES[S.importSource] || "bank or credit card";
      if (/\.csv$/i.test(file.name) || file.type === "text/csv"){
        const res = readTabular(parseCSV(await file.text()), S.importSource, file.name);
        Object.assign(r, {items: res.items, how: res.how, src: res.src, sig: res.sig});
      } else if (/\.pdf$/i.test(file.name) || file.type === "application/pdf"){
        r.msg = "Pulling text out of the PDF…"; render();
        const lines = await pdfLines(file);
        if (!lines.join("").trim()) throw new Error("This PDF has no readable text (it may be a scan). Try a CSV download or a screenshot instead.");
        if (sampleFn){
          const chunks = []; let cur = "";
          lines.forEach(l => { if (cur.length + l.length > 14000){ chunks.push(cur); cur = ""; } cur += l + "\n"; });
          if (cur) chunks.push(cur);
          let all = [];
          for (let i=0; i<chunks.length; i++){
            r.msg = `Claude is reading the statement${chunks.length>1?` (part ${i+1} of ${chunks.length})`:""}…`; render();
            all = all.concat(cleanAI(await sampleFn.json(AI_PROMPT(label, "Statement text:\n" + chunks[i]), {modelTier:"default"})));
          }
          Object.assign(r, {items: all, how: "Read from the PDF by Claude. Check a few amounts against the statement."});
        } else {
          Object.assign(r, {items: regexFromLines(lines), how: "Read from the PDF. Some rows may be missed, so compare the total with your statement."});
        }
        if (r.src === "auto") r.src = /paypal|synchrony/i.test(file.name + lines.slice(0,40).join(" ")) ? (/mastercard|synchrony|cashback/i.test(lines.slice(0,60).join(" ")) ? "paypal_mc" : "paypal") : /amazon/i.test(lines.slice(0,60).join(" ")) ? "chase_amazon" : /chase/i.test(lines.slice(0,60).join(" ")) ? "chase_bank" : "other";
      } else if (/^image\//.test(file.type)){
        if (!sampleFn || !sampleImages) throw new Error("Screenshots can’t be read. Use the CSV download or the PDF statement.");
        r.msg = "Claude is reading the screenshot…"; render();
        const res = await sampleFn.json(AI_PROMPT(label, "The statement or activity list is in the attached image."), {images:[file], modelTier:"default"});
        Object.assign(r, {items: cleanAI(res), how: "Read from the screenshot by Claude. Check the amounts."});
        if (r.src === "auto") r.src = "other";
      } else throw new Error("Use a CSV or PDF file.");
      if (!r.items.length) throw new Error("No transactions were found in this file. If it’s a PDF, try the CSV download instead.");
      r.state = "ready";
    }catch(e){
      r.state = "error";
      const code = e && e.code;
      r.msg = code === "not_granted" ? "Reading PDFs needs permission to use Claude. Allow it when asked, or use a CSV." :
              code === "rate_limited" ? "Too many files at once. Wait a minute and add this one again." :
              code === "prompt_too_large" ? "This statement is too long to read in one go. Try a CSV download." :
              (e && e.message) || "Couldn’t read this file.";
    }
    if (r.src === "auto") r.src = "other";
    render();
  }
}
function addImport(r){
  const items = r.items.map(i => ({...i, flow: r.flip ? -i.flow : i.flow}));
  const seen = new Set(S.inbox.seen), counts = {};
  let skipped = 0, dupCount = 0, added = 0, payCount = 0, outside = 0;
  const impId = uid();
  // recent confirmed transactions to check against
  const confirmed = [];
  periodList().forEach(p => (S.periods[p].txns||[]).forEach(t => confirmed.push({...t, p})));
  const used = new Set();
  const within = (a, b, n) => Math.abs((toD(a) - toD(b)) / 864e5) <= n;
  r.log = r.log || [];
  const L = (raw, outcome, note) => r.log.push({date: raw.date, desc: raw.desc, flow: r2(raw.flow), src: r.src, outcome, note: note || ""});
  for (const raw of items){
    const base = `${r.src}|${raw.date}|${raw.flow.toFixed(2)}|${norm(raw.desc)}`;
    { const rg = r.range || curRange(); if (rg && !(raw.date >= rg[0] && raw.date <= rg[1]) && !(raw.pay || (raw.flow > 0 && PAYCHECK_RE.test(raw.desc)) && raw.date >= rg[0])){ outside++; L(raw, "outside", `Dated outside ${short(rg[0])} to ${short(rg[1])}.`); continue; } }
    counts[base] = (counts[base] || 0) + 1;
    const fp = hash(base + "#" + counts[base]);
    if (seen.has(fp)){ skipped++; L(raw, "seen", "Came in on an earlier import or pull. It was confirmed, denied, or is already waiting in Review."); continue; }
    seen.add(fp); S.inbox.seen.push(fp);
    const it = {id: uid(), imp: impId, fp, src: r.src, date: raw.date, desc: raw.desc, orig: raw.desc, flow: r2(raw.flow), bank: r2(raw.flow), status:"pending"};
    fixDirection(it, raw.desc); applyShare(it, raw.desc);
    it.fund = suggest(it);
    const nm = (S.rules.names || {})[norm(raw.desc)]; if (nm) it.desc = nm;
    if (raw.pay || isCardPayment(it)){ payCount++; L(raw, "paid", isOwnReload(it) ? "Moving your own money into PayPal isn’t spending. It’s counted when you use it." : "Paying off a card isn’t new spending."); continue; }
    // already confirmed (spreadsheet, manual, or earlier import)?
    const amt = it.flow < 0 ? -it.flow : it.flow;
    const hitC = confirmed.find(t => !used.has(t.id) && Math.abs(Math.abs(+t.amount) - amt) < 0.005 && within(t.date, it.date, 4) && (t.fund === "income") === (it.flow > 0 && it.fund === "income"));
    if (hitC && it.fund !== "skip"){ logMerge(it, {desc: hitC.desc, date: hitC.date, amount: Math.abs(+hitC.amount), src: hitC.src, where: `confirmed in the ${short(hitC.p)} paycheck`}); used.add(hitC.id); it.status = "dup"; it.dupNote = `Already in your ${short(hitC.p)} paycheck as “${hitC.desc}” on ${short(hitC.date)}.`; dupCount++; L(raw, "dup", it.dupNote); S.inbox.items.push(it); continue; }
    // already sent to Review early while it was pending?
    const hitE = S.inbox.items.find(o => o.early && o.status === "pending" && !used.has(o.id) && o.src === it.src && Math.abs(o.flow - it.flow) < 0.005 && within(o.date, it.date, 4));
    if (hitE){ used.add(hitE.id); hitE.early = false; it.status = "dup"; it.dupNote = `Same charge you sent to Review early while it was pending (“${hitE.desc}” on ${short(hitE.date)}).`; logMerge(it, {desc: hitE.desc, date: hitE.date, amount: Math.abs(hitE.flow), src: hitE.src, where: "in Review"}); dupCount++; L(raw, "dup", it.dupNote); S.inbox.items.push(it); continue; }
    // overlaps with another account still in review?
    const hitI = S.inbox.items.find(o => o.status === "pending" && !used.has(o.id) && o.src !== it.src && Math.abs(o.flow - it.flow) < 0.005 && within(o.date, it.date, 4) && (o.src === "paypal" || it.src === "paypal"));
    if (hitI){
      used.add(hitI.id);
      const pp = hitI.src === "paypal" ? hitI : it, other = pp === it ? hitI : it;
      if (/paypal|pp\*/i.test(other.desc) && !/paypal/i.test(pp.desc)){ other.desc = `${pp.desc} (via PayPal)`; if (other.flow < 0 && isSavingsMove(other)) other.fund = "savings"; }
      logMerge(pp, {desc: other.desc, date: other.date, amount: Math.abs(other.flow), src: other.src, where: "in Review"});
      pp.status = "dup"; pp.dupNote = `Same charge as “${other.desc}” on ${SOURCES[other.src]||other.src}, ${short(other.date)}.`; dupCount++;
      if (pp === it){ L(raw, "dup", it.dupNote); S.inbox.items.push(it); continue; }
    }
    S.inbox.items.push(it); added++; L(raw, "review", it.fund === "skip" ? "Pre-set to Skip, so check it in Review." : "");
  }
  S.inbox.importLog = [{id: impId, at: Date.now(), dev: deviceId(), devName: deviceName(), name: r.name || "Import", src: r.src, added, dups: dupCount, skipped, paid: payCount, outside, total: items.length}, ...(S.inbox.importLog || [])].slice(0, 60);
  r.state = "added";
  r.msg = [`${added} sent to Review`, dupCount && `${dupCount} hidden as duplicates`, payCount && `${payCount} card payment${payCount>1?"s":""} left out`, skipped && `${skipped} already imported`, outside && `${outside} outside this paycheck left out`].filter(Boolean).join(", ") + ".";
  render(); saveInbox();
}
const CARD_SRC = ["paypal_mc", "chase_amazon"];
const CARD_PAY_RE = /payment|thank you|autopay|auto pay|epay/i;
function isCardPayment(it){
  // Paying off a card isn't spending: on the card it shows as a credit, at Chase checking as a debit to the card company.
  if (it.flow > 0 && CARD_SRC.includes(it.src) && CARD_PAY_RE.test(it.desc) && !/refund|return/i.test(it.desc)) return true;
  if (it.flow < 0 && it.src === "chase_bank" && TRANSFER_RE.test(it.desc)) return true;
  if (isOwnReload(it)) return true;
  // Paying a card bill from PayPal or anywhere else: the card's own charges are already counted one by one.
  if (it.flow < 0 && CARD_BILL_RE.test(it.orig || it.desc) && !/money transfer from|cash ?back reward|refund/i.test(it.orig || it.desc)) return true;
  return false;
}
// Reloading your own PayPal from Chase (shows at Chase as "Visa Direct" with your name). The spending is counted when you use the money in PayPal.
function isOwnReload(it){
  const t = [it.desc, it.orig].filter(Boolean).join(" ");
  const last = String(S.settings.selfName || "").trim().split(/\s+/).slice(-1)[0];
  if (it.flow < 0 && /visa direct/i.test(t) && last && t.toLowerCase().includes(last.toLowerCase())) return true;
  if (it.flow < 0 && /paypal.*(add (to )?balance|add funds|add money)/i.test(t)) return true;
  // The PayPal side of a reload: "Money Transfer from VISA Debit Card ••••6976", "Add money from bank". Not cashback.
  if (it.flow > 0 && /add(ed)? (funds|money)|money added|instant transfer from|transfer from .*(debit|visa|bank|checking|chase|savings acc)/i.test(t) && !/cash ?back|reward/i.test(t)) return true;
  return false;
}
const CARD_BILL_RE = /paypal cashback mastercard|paypal cash back mastercard|paypal mastercard|paypal credit card|synchrony|syncb|chase card services|chase credit crd|payment to chase card|amazon (prime )?(store )?card|credit card (bill|payment)|card payment|epay/i;
function suggest(it){
  if (it.flow < 0 && isSavingsMove(it)) return "savings";
  const k = norm(it.orig || it.desc);
  if (k && S.rules.map[k]){ const f = S.rules.map[k]; if ((it.flow > 0) === ["income","paycheck"].includes(f) || f === "skip" || (f === "personal")) return f; }
  if (it.flow > 0 && PAYCHECK_RE.test(it.desc)) return "paycheck";
  if (TRANSFER_RE.test(it.desc)) return "skip";
  if (it.flow < 0 && GAS_RE.test(it.desc)) return "gas";
  if (it.flow > 0) return (it.src === "chase_bank" || it.src === "paypal") && !/refund|return|reversal|credit/i.test(it.desc) ? "income" : "personal";
  return "personal";
}

/* ---------- export ---------- */
function csvText(){
  const rows = [["Paycheck","Paycheck amount","Date","Description","Fund","Category","Amount","Source","Details"]];
  periodList().forEach(p => { const per = S.periods[p]; (per.txns||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)).forEach(t => rows.push([p, per.amount, t.date, t.desc, FUNDS[t.fund]?.label||t.fund, category(t), t.amount, SOURCES[t.src]||t.src||"", t.details||""])); });
  const csv = rows.map(r => r.map(c => { c = String(c ?? ""); return /[",\n]/.test(c) ? `"${c.replace(/"/g,'""')}"` : c; }).join(",")).join("\n");
  return csv;
}
function exportCSV(){ saveFile(`payday-export-${todayIso()}.csv`, csvText(), "text/csv"); }


/* ---------- files, backup & install (standalone) ---------- */
function saveFile(name, text, type){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function saveBlob(name, blob){
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function xlsxSheet(){
  const list = periodList(), cur = list[S.pIdx === null || S.pIdx >= list.length ? list.length - 1 : S.pIdx];
  openSheet(`<h2>Export like my spreadsheet</h2>
    <p class="muted" style="margin:-6px 0 14px">An Excel file laid out like your old paycheck sheet: Personal, Gas, Debt, Extra income and Savings, with the same colors. Opens in Google Sheets too.</p>
    <div class="row"><button class="btn" data-act="xlsx-go" data-which="one">The ${esc(short(cur))} paycheck</button><button class="btn ghost" data-act="xlsx-go" data-which="all">All ${list.length} paychecks, one tab each</button></div>`);
}
const XML = v => String(v).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
// Builds a real .xlsx (with colors) using the zip library Payday already has.
async function buildXlsx(sheets){
  const FILLS = {none:0, yellow:2, green:3, orange:4, black:5, red:6, blue:7, gray:8};
  const fillXml = ['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',
    ...["FFFFFF00","FF00FF00","FFFF9900","FF000000","FFFF6B6B","FF6FA8DC","FFE7E6E6"].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`)];
  const xfs = [], xfKey = {};
  const style = o => { const k = JSON.stringify(o); if (xfKey[k] === undefined){ xfKey[k] = xfs.length; xfs.push(o); } return xfKey[k]; };
  style({});
  const col = n => { let s = ""; n++; while (n){ const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const sheetXml = sh => {
    const rows = sh.rows.map((r, ri) => `<row r="${ri+1}">${r.map((c, ci) => {
      if (c === null || c === undefined || c === "") return "";
      const cell = typeof c === "object" ? c : {v: c};
      const st = style({font: cell.bold ? (cell.fill === "black" ? 2 : 1) : (cell.fill === "black" ? 2 : 0), fill: FILLS[cell.fill || "none"], money: typeof cell.v === "number"});
      const ref = col(ci) + (ri+1);
      if (cell.v === undefined || cell.v === "") return `<c r="${ref}" s="${st}"/>`;
      return typeof cell.v === "number" ? `<c r="${ref}" s="${st}"><v>${cell.v}</v></c>` : `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${XML(cell.v)}</t></is></c>`;
    }).join("")}</row>`).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${sh.cols.map((w, i) => `<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData></worksheet>`;
  };
  const sheetFiles = sheets.map(sheetXml);
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="${fillXml.length}">${fillXml.join("")}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.map(o => `<xf numFmtId="${o.money ? 164 : 0}" fontId="${o.font || 0}" fillId="${o.fill || 0}" borderId="0" xfId="0"${o.money ? ' applyNumberFormat="1"' : ""}${o.font ? ' applyFont="1"' : ""}${o.fill ? ' applyFill="1"' : ""}/>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sh, i) => `<sheet name="${XML(sh.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  sheetFiles.forEach((x, i) => zip.file(`xl/worksheets/sheet${i+1}.xml`, x));
  zip.file("xl/styles.xml", stylesXml);
  return zip.generateAsync({type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
// One paycheck laid out like the old Google Sheet tab.
function paycheckSheet(p){
  const per = S.periods[p], c = calc(p), st = S.settings, tx = (per.txns || []).slice().sort((a,b) => a.date.localeCompare(b.date));
  const d = toD(p), name = `${d.getMonth()+1}${d.getDate()}${String(d.getFullYear()).slice(2)}`;
  const mdy = x => { const t = toD(x); return `${t.getMonth()+1}/${t.getDate()}/${t.getFullYear()}`; };
  const pc = v => `${Math.round(v * 10000) / 100}%`;
  const rows = [], blank = () => rows.push([]);
  const head = (title, fill) => rows.push([{v: title, bold: true, fill}, {v: "Date", bold: true, fill: "black"}, {v: "Where it was charged (and details)", bold: true, fill: "black"}, {v: "Amount", bold: true, fill: "black"}]);
  const items = (f, colors) => { const list = tx.filter(t => t.fund === f); if (!list.length) rows.push(["", {v: "", fill: colors[0]}, "(none)", {v: "", fill: colors[1]}]); list.forEach(t => rows.push(["", {v: mdy(t.date), fill: colors[0]}, t.desc + (t.details ? ` (${t.details})` : ""), {v: r2(+t.amount), fill: colors[1]}])); };
  const line = (label, v, bold, fill) => rows.push([{v: label, bold, fill}, "", "", {v: r2(v), bold, fill}]);
  rows.push([{v: "PAYCHECK", bold: true, fill: "black"}, {v: mdy(p), bold: true}, {v: "PAYCHECK TOTAL", bold: true, fill: "black"}, {v: r2(c.pay), bold: true, fill: "green"}]);
  rows.push(["", "", `${mdy(p)} to ${mdy(periodEnd(p))}`]);
  if (per.note) rows.push([{v: "NOTES", bold: true}, "", per.note]);
  blank();
  head("PERSONAL", "yellow"); items("personal", ["yellow", "green"]);
  line(`Personal (${pc(st.personalPct)} of paycheck${c.extra ? " + extra income share" : ""})`, c.personalBudget);
  if (c.rolledIn) line("Left over from last paycheck", c.rolledIn);
  if (c.owedIn) line("Overspending carried in", -c.owedIn);
  line("Spent", -c.personalSpent);
  line("PERSONAL FUND REMAINING", c.personalLeft, true, "orange");
  blank();
  head("GAS", "orange"); items("gas", ["yellow", "green"]);
  line("Gas fund", c.gasBudget); line("REMAINING GAS FUND", c.gasLeft, true, "orange");
  blank();
  head("DEBT", "red"); items("debt", ["yellow", "green"]);
  line(`Debt (${pc(st.debtPct)} if needed)`, c.debtBudget); line("DEBT PAID", c.debtSpent, true, "orange");
  blank();
  head("EXTRA INCOME", "blue"); items("income", ["yellow", "green"]);
  line("TOTAL", c.extra, true, "orange");
  if (c.extra){ line(`To savings (${pc(st.extraSavingsPct)})`, c.savingsExtra); if (st.extraGasPct) line(`To gas (${pc(st.extraGasPct)})`, r2(c.extra * st.extraGasPct)); line("To personal", r2(c.extra * (1 - st.extraSavingsPct - (st.extraGasPct || 0)))); }
  blank();
  head("SAVINGS", "green");
  line(`From paycheck (${pc(st.savingsPct)})`, c.savingsBase);
  if (c.savingsExtra) line("From extra income", c.savingsExtra);
  if (c.leftoverSave) line("Share of last paycheck’s leftover", c.leftoverSave);
  line("Savings for this paycheck", c.savings, true, "green");
  items("savings", ["yellow", "green"]);
  const L = savingsLedger(p);
  if (L){ if (L.before) line(L.before > 0 ? "Left to move from before" : "Ahead from before", L.before); line("Moved this paycheck", L.moved); line("STILL TO MOVE", Math.max(0, L.left), true, "orange"); }
  return {name, rows, cols: [34, 12, 52, 14]};
}
async function exportXlsx(which){
  if (!window.JSZip){ toast("The file builder didn’t load. Reload the app and try again."); return; }
  const list = periodList(), cur = list[S.pIdx === null || S.pIdx >= list.length ? list.length - 1 : S.pIdx];
  const ps = which === "all" ? list.slice().reverse() : [cur];
  const used = {}, sheets = ps.map(p => { const sh = paycheckSheet(p); let n = sh.name, i = 2; while (used[n]) n = sh.name + "-" + i++; used[n] = 1; sh.name = n; return sh; });
  try{
    const blob = await buildXlsx(sheets);
    saveBlob(which === "all" ? `Payday paychecks ${todayIso()}.xlsx` : `Payday ${sheets[0].name}.xlsx`, blob);
    closeSheet(); toast("Saved to your Downloads.");
  }catch(e){ toast("Couldn’t build the file. Try again."); }
}
function lastBackup(){ try{ return localStorage.getItem("payday-last-backup"); }catch(e){ return null; } }
function backupData(){
  let docs = {};
  try{ docs = JSON.parse(localStorage.getItem(LKEY) || "{}"); }catch(e){}
  saveFile(`payday-backup-${todayIso()}.json`, JSON.stringify({app:"payday", version:1, exported:new Date().toISOString(), docs}), "application/json");
  try{ localStorage.setItem("payday-last-backup", todayIso()); }catch(e){}
  render(); toast("Backup saved to your Downloads folder.");
}
let pendingRestore = null;
async function readBackup(file){
  const name = file && file.name ? file.name : "that file";
  try{
    if (/\.zip$/i.test(name)) { toast(`“${name}” is the app download, not the backup. Pick payday-backup-2026-10-29.json.`); return; }
    let text = await file.text();
    text = text.replace(/^\uFEFF/, "").trim();
    let data;
    try{ data = JSON.parse(text); }
    catch(e){
      // Some phones wrap or rename the download; look for the backup inside it.
      const i = text.indexOf('{"app":"payday"');
      if (i < 0) throw new Error("notjson");
      data = JSON.parse(text.slice(i, text.lastIndexOf("}") + 1));
    }
    let docs = data && data.app === "payday" && data.docs ? data.docs : null;
    if (!docs && data && typeof data === "object" && Object.keys(data).some(k => /^p-\d{4}-\d{2}-\d{2}$/.test(k))) docs = data;
    if (!docs) throw new Error("notpayday");
    const n = Object.keys(docs).filter(k => k.startsWith("p-")).length;
    if (!n) throw new Error("empty");
    pendingRestore = docs;
    openSheet(`<h2>Restore this backup?</h2><p class="muted">It has ${n} paycheck${n===1?"":"s"}${data.exported?`, saved ${esc(new Date(data.exported).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}))}`:""}. Everything currently in the app on this device will be replaced.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="do-restore">Restore</button></div>`);
  }catch(e){
    const kb = file && file.size ? ` (${Math.max(1, Math.round(file.size/1024))} KB)` : "";
    toast(`“${name}”${kb} isn’t a Payday backup. The right file is about 47 KB and starts with payday-backup.`);
  }
}
function doRestore(){
  if (!pendingRestore) return;
  const docs = pendingRestore, cur = readLocal();
  Object.keys(cur).forEach(id => { if (!(id in docs)) store.remove(id); });
  Object.entries(docs).forEach(([id, body]) => store.save(id, body));
  applyDocs(docs); pendingRestore = null; S.pIdx = null; closeSheet(); S.view = "home"; render(); toast("Backup restored.");
}
let installEvt = null;
// A zip shared to Payday from another app arrives through the service worker and waits here.
async function takeSharedFile(){
  if (!/[?&]shared=1/.test(location.search)) return;
  history.replaceState(null, "", location.pathname + location.hash);
  try{
    const cache = await caches.open("payday-share");
    const key = new URL("./__shared__", location.href).href, res = await cache.match(key);
    if (!res){ toast("The shared file didn’t come through. Try sharing it again."); return; }
    const blob = await res.blob(), name = decodeURIComponent(res.headers.get("x-name") || "shared.zip");
    await cache.delete(key);
    const file = new File([blob], name, {type: blob.type || "application/zip"});
    S.view = "settings"; render();
    setTimeout(() => prepareUpdate(file), 300);
  }catch(e){ toast("Couldn’t read the shared file."); }
}
function setupPWA(){
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (S.view === "settings") render(); });
  window.addEventListener("appinstalled", () => { installEvt = null; toast("Installed. Open Payday from your home screen."); });
}


/* ---------- sync (Firebase) and Google Drive backups ---------- */
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const FB = {auth:null, db:null, user:null, unsub:null, linking:false};
let driveTok = null, driveBusy = false, cloudSnaps = null;
const lsGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const lsSet = (k, v) => { try{ v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); }catch(e){} };
function fbConfig(){ try{ return JSON.parse(lsGet("payday-fb") || "null"); }catch(e){ return null; } }
function parseConfig(text){
  const cfg = {}; let m; const re = /["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g;
  while ((m = re.exec(text))) cfg[m[1]] = m[2];
  return cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId ? {apiKey:cfg.apiKey, authDomain:cfg.authDomain, projectId:cfg.projectId, appId:cfg.appId, storageBucket:cfg.storageBucket, messagingSenderId:cfg.messagingSenderId} : null;
}
function deviceLink(){ const c = fbConfig(); return c ? location.origin + location.pathname + "#fb=" + btoa(JSON.stringify(c)) : ""; }
function takeLinkFromUrl(){
  const h = location.hash;
  if (!h.startsWith("#fb=")) return;
  try{ const c = JSON.parse(atob(decodeURIComponent(h.slice(4)))); if (c.apiKey && c.projectId){ lsSet("payday-fb", JSON.stringify(c)); setTimeout(() => toast("Sync is set up on this device. Sign in with Google in Settings."), 400); } }catch(e){}
  history.replaceState(null, "", location.pathname);
}
function initFirebase(){
  const cfg = fbConfig();
  if (!cfg || !window.firebase || FB.auth) return;
  try{
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    FB.auth = firebase.auth(); FB.db = firebase.firestore();
    FB.db.enablePersistence({synchronizeTabs:true}).catch(() => {});
    FB.auth.onAuthStateChanged(u => { FB.user = u; if (u) attachCloud(u); else detachCloud(); render(); if (u){ plaidResumeOAuth(); if (S.view === "accounts") plaidAutoLoad(); } });
  }catch(e){ toast("That Firebase setup didn’t work. Remove it in Settings and paste it again."); }
}
function mergeDocs(cloud, local){
  const out = {...local, ...cloud};
  for (const id of Object.keys(local)){
    const c = cloud[id], l = local[id]; if (!c) continue;
    if (Array.isArray(c.txns) || Array.isArray(l.txns)){
      const ids = new Set((c.txns || []).map(t => t.id));
      out[id] = {...c, txns: [...(c.txns || []), ...(l.txns || []).filter(t => !ids.has(t.id))]};
    } else if (id === "inbox"){
      const ids = new Set((c.items || []).map(t => t.id)), fps = new Set((c.items || []).map(t => t.fp));
      out[id] = {...c, items: [...(c.items || []), ...(l.items || []).filter(t => !ids.has(t.id) && !fps.has(t.fp))], seen: [...new Set([...(c.seen || []), ...(l.seen || [])])].slice(-4000)};
    } else if (id === "rules"){
      out[id] = {...l, ...c, map: {...(l.map || {}), ...(c.map || {})}, names: {...(l.names || {}), ...(c.names || {})}};
    } else if (id === "settings"){
      out[id] = {...l, ...c, formats: {...(l.formats || {}), ...(c.formats || {})}};
    }
  }
  return out;
}
async function attachCloud(u){
  if (FB.linking || store.cloud) return;
  FB.linking = true;
  const userRef = FB.db.collection("users").doc(u.uid), ref = userRef.collection("docs");
  try{
    if (lsGet("payday-linked") !== u.uid){
      // First time this device joins: combine what's here with what's in the cloud, losing nothing.
      const snap = await ref.get({source:"server"});
      const cloud = {}; snap.docs.forEach(d => { cloud[d.id] = d.data(); });
      const merged = mergeDocs(cloud, readLocal());
      const batch = FB.db.batch(); let n = 0;
      for (const [id, body] of Object.entries(merged)) if (JSON.stringify(body) !== JSON.stringify(cloud[id])){ batch.set(ref.doc(id), cleanDoc(body)); n++; }
      if (n) await batch.commit();
      lsSet("payday-linked", u.uid);
    }
  }catch(e){
    FB.linking = false;
    toast("Connect to the internet to finish turning on sync.");
    window.addEventListener("online", () => { if (FB.user) attachCloud(FB.user); }, {once:true});
    return;
  }
  store.cloud = {ref, uid: u.uid}; S.mode = "cloud"; FB.linking = false;
  FB.unsub = ref.onSnapshot(snap => {
    // Our own not-yet-synced writes echo back mid-save with a half-updated picture (e.g. new transaction
    // but old review list), which brought confirmed items back. This device's state is already current, so skip them.
    if (S.ready && snap.metadata.hasPendingWrites) return;
    const docs = {}; snap.docs.forEach(d => { docs[d.id] = d.data(); });
    writeLocal(docs); if (DEMO) return; applyDocs(docs); S.ready = true; setTimeout(processAutopull, 50);
    if (typeof lbSchedule === "function") lbSchedule();
    if (isTyping() || $("#sheetRoot").innerHTML) S.deferRender = true; else render();
  }, err => toast("Sync paused (" + (err.code || "error") + "). Your changes are saved on this device."));
  ref.onSnapshot({includeMetadataChanges: true}, snap => { SYNC.pending = snap.docs.filter(d => d.metadata.hasPendingWrites).length; SYNC.fromCache = snap.metadata.fromCache; if (!SYNC.pending && !SYNC.fromCache) SYNC.at = Date.now(); paintSync(); }, () => {});
  dailyCloudSnapshot();
  if (driveOn() && lsGet("payday-drive-last") !== todayIso() && driveTok) driveBackup();
}
function detachCloud(){
  if (FB.unsub){ FB.unsub(); FB.unsub = null; }
  if (store.cloud){ store.cloud = null; S.mode = "local"; applyDocs(readLocal()); render(); }
}
async function signIn(){
  if (!FB.auth){ toast("Paste your Firebase setup first."); return; }
  const p = new firebase.auth.GoogleAuthProvider(); p.addScope(DRIVE_SCOPE);
  try{
    const res = await FB.auth.signInWithPopup(p);
    const t = res.credential && res.credential.accessToken;
    if (t) driveTok = {token: t, exp: Date.now() + 50*60000};
    if (lsGet("payday-drive") === null) lsSet("payday-drive", "on");
  }catch(e){
    const c = e && e.code;
    toast(c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request" ? "Sign-in cancelled." :
          c === "auth/unauthorized-domain" ? `Add ${location.hostname} to Authorized domains in Firebase (guide step 3).` :
          c === "auth/operation-not-allowed" ? "Turn on Google sign-in in Firebase (guide step 2)." :
          c === "auth/popup-blocked" ? "Your browser blocked the sign-in window. Allow pop-ups for this site and try again." :
          "Couldn’t sign in (" + (c || e.message) + ").");
  }
}
async function dailyCloudSnapshot(){
  if (!store.cloud) return;
  const col = FB.db.collection("users").doc(store.cloud.uid).collection("snapshots"), id = "day-" + todayIso();
  try{
    const ex = await col.doc(id).get({source:"server"});
    if (ex.exists) return;
    await col.doc(id).set({at: Date.now(), data: JSON.stringify(readLocal())});
    const all = await col.get({source:"server"});
    const days = all.docs.filter(d => d.id.startsWith("day-")).sort((a,b) => a.id.localeCompare(b.id));
    for (const d of days.slice(0, Math.max(0, days.length - 30))) await d.ref.delete();
  }catch(e){}
}
async function loadCloudSnaps(){
  if (!store.cloud) return;
  cloudSnaps = "loading"; render();
  try{
    const all = await FB.db.collection("users").doc(store.cloud.uid).collection("snapshots").get({source:"server"});
    cloudSnaps = all.docs.map(d => ({id: d.id, at: d.data().at})).sort((a,b) => b.at - a.at);
  }catch(e){ cloudSnaps = null; toast("Couldn’t load daily backups. Check your connection."); }
  render();
}
async function restoreCloudSnap(id){
  try{
    const d = await FB.db.collection("users").doc(store.cloud.uid).collection("snapshots").doc(id).get({source:"server"});
    const docs = JSON.parse(d.data().data);
    const n = Object.keys(docs).filter(k => k.startsWith("p-")).length;
    pendingRestore = docs;
    openSheet(`<h2>Go back to this backup?</h2><p class="muted">From ${esc(new Date(d.data().at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}))}, with ${n} paychecks. Everything will be replaced on all your devices. Today’s data is backed up first, so you can undo this.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="do-restore-cloud">Restore</button></div>`);
  }catch(e){ toast("Couldn’t open that backup."); }
}
async function restoreCloudConfirm(){
  try{ await FB.db.collection("users").doc(store.cloud.uid).collection("snapshots").doc("undo-" + Date.now()).set({at: Date.now(), data: JSON.stringify(readLocal())}); }catch(e){}
  doRestore();
}
function driveOn(){ return lsGet("payday-drive") === "on"; }
async function getDriveToken(){
  if (driveTok && driveTok.exp > Date.now() + 60000) return driveTok.token;
  const p = new firebase.auth.GoogleAuthProvider(); p.addScope(DRIVE_SCOPE);
  if (FB.user && FB.user.email) p.setCustomParameters({login_hint: FB.user.email});
  const res = await FB.user.reauthenticateWithPopup(p);
  const t = res.credential && res.credential.accessToken;
  if (!t) throw new Error("no-token");
  driveTok = {token: t, exp: Date.now() + 50*60000};
  return t;
}
async function driveFetch(url, opts = {}){
  const r = await fetch(url, {...opts, headers: {...(opts.headers || {}), Authorization: "Bearer " + driveTok.token}});
  if (!r.ok){ let msg = r.status + ""; try{ const j = await r.json(); msg = (j.error && j.error.message) || msg; }catch(e){} const err = new Error(msg); err.status = r.status; throw err; }
  return r.status === 204 ? null : r.json();
}
async function driveBackup(){
  if (!FB.user || driveBusy) return;
  driveBusy = true;
  try{
    await getDriveToken();
    const API = "https://www.googleapis.com/drive/v3/files";
    const q = encodeURIComponent("name='Payday backups' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    let folder = ((await driveFetch(`${API}?q=${q}&fields=files(id)`)).files || [])[0];
    if (!folder) folder = await driveFetch(`${API}?fields=id`, {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({name:"Payday backups", mimeType:"application/vnd.google-apps.folder"})});
    const name = `payday-backup-${todayIso()}.json`;
    const q2 = encodeURIComponent(`'${folder.id}' in parents and trashed=false`);
    const files = (await driveFetch(`${API}?q=${q2}&fields=files(id,name)&pageSize=500`)).files || [];
    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify({name, parents:[folder.id], mimeType:"application/json"})], {type:"application/json"}));
    form.append("file", new Blob([JSON.stringify({app:"payday", version:1, exported:new Date().toISOString(), docs: readLocal()})], {type:"application/json"}));
    await driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {method:"POST", body: form});
    for (const f of files.filter(f => f.name === name)) await driveFetch(`${API}/${f.id}`, {method:"DELETE"}).catch(() => {});
    const old = files.filter(f => f.name !== name && /^payday-backup-/.test(f.name)).sort((a,b) => a.name.localeCompare(b.name));
    for (const f of old.slice(0, Math.max(0, old.length - 59))) await driveFetch(`${API}/${f.id}`, {method:"DELETE"}).catch(() => {});
    lsSet("payday-drive-last", todayIso()); lsSet("payday-last-backup", todayIso());
    toast("Backed up to Google Drive.");
  }catch(e){
    const c = e && e.code;
    if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") toast("Google Drive backup skipped. It’ll try again tomorrow.");
    else if (c === "auth/popup-blocked") toast("Allow pop-ups for this site so Drive backups can run.");
    else if (e && e.status === 403 && /drive api|not been used|disabled/i.test(e.message)) toast("Turn on the Google Drive API for your Firebase project (guide step 6).");
    else toast("Google Drive backup didn’t work (" + (c || e.message) + ").");
  }
  driveBusy = false; render();
}
// The daily Drive backup runs on your first tap of the day, because Google only hands out a Drive pass after a tap.
document.addEventListener("click", e => {
  if (!driveOn() || !FB.user || driveBusy || e.target.closest("[data-act=drive-now],[data-act=drive-off]")) return;
  const today = todayIso();
  if (lsGet("payday-drive-last") === today || lsGet("payday-drive-tried") === today) return;
  lsSet("payday-drive-tried", today);
  driveBackup();
}, true);

/* ---------- toast ---------- */
let toastT;
function toast(msg){ clearTimeout(toastT); $("#toastRoot").innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`; toastT = setTimeout(() => $("#toastRoot").innerHTML = "", 3600); }

/* ---------- events ---------- */
document.addEventListener("click", async e => {
  const tab = e.target.closest("[data-tab]");
  if (tab){ closeSheet(); if (tab.dataset.tab === "month") S.month = null; go(tab.dataset.tab); return; }
  if (S.rsel && S.view === "review"){ const art = e.target.closest("article.rv"); if (art && !e.target.closest("button,input,select,a,label,summary")){ const cb = art.querySelector("[data-rsel],[data-rselg]"); if (cb){ cb.checked = !cb.checked; cb.dispatchEvent(new Event("change", {bubbles:true})); return; } } }
  if (e.target.closest("[data-gadd]")){ const box = $("#g-rows"); const div = document.createElement("div"); box.insertAdjacentHTML("beforeend", `<div class="goal-row" data-gid="${uid()}" style="display:grid;grid-template-columns:1fr 120px auto;gap:8px;align-items:center;margin-bottom:8px"><input class="input" data-g="name" placeholder="Goal, e.g. Car fund" aria-label="Goal name"><input class="input num" data-g="target" inputmode="decimal" placeholder="$ target" aria-label="Target amount"><span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="iconbtn" data-gmove="-1" aria-label="Move up" style="width:34px;height:34px">↑</button><button type="button" class="iconbtn" data-gdel aria-label="Remove goal" style="width:34px;height:34px">✕</button></span></div>`); box.lastElementChild.querySelector("input").focus(); return; }
  if (e.target.closest("[data-gdel]")){ e.target.closest(".goal-row").remove(); return; }
  if (e.target.closest("[data-gmove]")){ const r = e.target.closest(".goal-row"); if (r.previousElementSibling) r.parentElement.insertBefore(r, r.previousElementSibling); return; }
  const fh = e.target.closest("h2[data-fold]");
  if (fh && S.view === "settings"){ const t = fh.dataset.fold; S.setOpen = S.setOpen || new Set(); S.setOpen.has(t) ? S.setOpen.delete(t) : S.setOpen.add(t); enhanceSettings(); return; }
  const pd = e.target.closest("[data-pickd]");
  if (pd){ pd.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === pd)); return; }
  const sh = e.target.closest("[data-share]");
  if (sh){ const it = S.inbox.items.find(i => i.id === ($("[data-act=save-item]") || {dataset:{}}).dataset.id); if (it){ const b = Math.abs(it.bank !== undefined ? it.bank : it.flow); $("#i-amt").value = r2(b * +sh.dataset.share).toFixed(2); } return; }
  const pf = e.target.closest("[data-pickf]");
  if (pf){ pf.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === pf)); return; }
  const el = e.target.closest("[data-act]"); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;
  if (a === "prev"){ S.sel = null; S.pf = {}; S.pIdx--; render(); }
  else if (a === "next"){ S.sel = null; S.pf = {}; S.pIdx++; render(); }
  else if (a === "close") closeSheet();
  else if (a === "new-period") periodSheet(false);
  else if (a === "edit-pay") periodSheet(true);
  else if (a === "save-period"){
    const amt = r2(parseAmt($("#p-amt").value)), edit = el.dataset.edit === "1";
    if (!(amt > 0)){ toast("Enter the paycheck amount."); return; }
    const note = $("#p-note") ? $("#p-note").value.trim() : "";
    if (edit){
      const p = periodList()[S.pIdx]; S.periods[p].amount = amt; if (note) S.periods[p].note = note; else delete S.periods[p].note;
      const cv = $("#p-carry") ? $("#p-carry").value.trim() : "";
      if (cv === "") delete S.periods[p].carryIn;
      else {
        let n = r2(parseAmt(cv)); if (isNaN(n) || n < 0){ toast("Use a number for the carried-over amount, like 108.49."); return; }
        n = r2(n * (+($("#p-carry").dataset.sign) || 1));
        const now = calc(p); if (!(now.autoCarry && Math.abs(n - now.carry) < 0.005)) S.periods[p].carryIn = n;
      }
      closeSheet(); render(); savePeriod(p); toast("Paycheck updated.");
    }
    else {
      const d = $("#p-date").value; if (!d){ toast("Pick the paystub date."); return; }
      if (S.periods[d]){ toast("There’s already a paycheck on that date."); return; }
      { const nb = nearPaycheck(d); if (nb){ const n = Math.abs(dayGap(nb, d)); toast(`There’s already a paycheck starting ${short(nb)}, just ${n} day${n===1?"":"s"} away. If you were paid early or late, edit that one instead.`); return; } }
      const usual = usualFor(d);
      S.periods[d] = {kind:"period", date:d, amount:amt, txns:[]}; if (note) S.periods[d].note = note; if (usual) S.periods[d].usual = usual;
      S.pIdx = periodList().indexOf(d); closeSheet(); render(); savePeriod(d); toast(`Started the ${short(d)} paycheck.`);
    }
  }
  else if (a === "del-period"){ const p = periodList()[S.pIdx]; delete S.periods[p]; S.pIdx = null; closeSheet(); render(); store.remove("p-" + p); toast("Paycheck deleted."); }
  else if (a === "edit-tx"){ const f = findTx(id); if (!f) return; if (isClosed(f.p)) closedGuard(f.p, {type: "edit", id}); else txSheet(f.t); }
  else if (a === "save-tx"){
    const amt = r2(parseAmt($("#t-amt").value)), desc = $("#t-desc").value.trim(), date = $("#t-date").value;
    const fund = ($("#fundPick [aria-pressed=true]") || {}).dataset?.pickf || "personal";
    if (!amt){ toast("Enter an amount."); return; }
    if (!date){ toast("Pick a date."); return; }
    const touched = new Set();
    let t;
    let before = null;
    if (id){ const f = findTx(id); if (!f) return; t = f.t; before = {p: f.p, t: clone(f.t), id}; S.periods[f.p].txns = S.periods[f.p].txns.filter(x => x.id !== id); touched.add(f.p); }
    else t = {id: uid(), src:"manual"};
    const details = $("#t-details").value.trim(), cat = $("#t-cat") ? $("#t-cat").value : "";
    Object.assign(t, {amount: amt, desc: desc || "Untitled", date, fund, details}); if (!details) delete t.details;
    if (cat) t.cat = cat; else delete t.cat;
    { const tg = parseTags($("#t-tags") ? $("#t-tags").value : ""); if (tg.length) t.tags = tg; else delete t.tags; }
    if ($("#t-oneoff")){ if ($("#t-oneoff").checked) t.oneoff = true; else delete t.oneoff; }
    if ($("#t-star")){ if ($("#t-star").checked || $("#t-starnote").value.trim()) t.star = {note: $("#t-starnote").value.trim(), at: (t.star && t.star.at) || Date.now()}; else delete t.star; }
    if (before && before.t.date !== date) delete t.pinP;
    const p = t.pinP && S.periods[t.pinP] ? t.pinP : periodFor(date); (S.periods[p].txns = S.periods[p].txns || []).push(t); touched.add(p);
    if (before) logHist({kind: "edit", text: `Edited “${t.desc}” (${money(Math.abs(t.amount))})`, before, afterP: p});
    else logHist({kind: "add", text: `Added “${t.desc}” (${money(Math.abs(t.amount))})`, p, tid: t.id});
    closeSheet(); render(); for (const q of touched) await savePeriod(q); toast(id ? "Saved." : "Added.");
  }
  else if (a === "tx-select"){ const p = periodList()[S.pIdx]; if (isClosed(p)) closedGuard(p, {type: "select"}); else { S.sel = new Set(); render(); } }
  else if (a === "tx-select-cancel"){ S.sel = null; render(); }
  else if (a === "tx-toggle"){ if (S.sel){ S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); render(); } }
  else if (a === "tx-select-all"){
    const per = S.periods[periodList()[S.pIdx]]; const all = (per && per.txns || []).map(t => t.id);
    S.sel = S.sel && S.sel.size === all.length ? new Set() : new Set(all); render();
  }
  else if (a === "tx-bulk-delete"){
    const n = S.sel ? S.sel.size : 0; if (!n) return;
    openSheet(`<h2>Delete ${n} transaction${n===1?"":"s"}?</h2><p class="muted">They’ll be removed from this paycheck and its totals. This can’t be undone.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn danger" data-act="tx-bulk-confirm">Delete ${n}</button></div>`);
  }
  else if (a === "tx-bulk-confirm"){
    const p = periodList()[S.pIdx], per = S.periods[p]; if (!per || !S.sel) { closeSheet(); return; }
    const gone = (per.txns || []).filter(t => S.sel.has(t.id)), n = gone.length;
    if (n) logHist({kind: "delete", text: `Deleted ${n} transaction${n===1?"":"s"} from the ${short(p)} paycheck`, list: gone.map(t => ({p, t}))});
    per.txns = (per.txns || []).filter(t => !S.sel.has(t.id));
    S.sel = null; closeSheet(); render(); await savePeriod(p); toast(`${n} deleted.`);
  }
  else if (a === "del-tx"){ const f = findTx(id); if (!f) return; logHist({kind: "delete", text: `Deleted “${f.t.desc}” (${money(Math.abs(f.t.amount))})`, list: [{p: f.p, t: f.t}]}); S.periods[f.p].txns = S.periods[f.p].txns.filter(x => x.id !== id); closeSheet(); render(); savePeriod(f.p); toast("Deleted."); }
  else if (a === "pick"){ const it = S.inbox.items.find(i => i.id === id); if (it){ it.fund = el.dataset.fund; render(); saveInbox(); } }
  else if (a === "confirm") confirmItems([id]);
  else if (a === "confirm-all") confirmItems(visibleReview().map(i => i.id));
  else if (a === "deny") denyItem(id);
  else if (a === "undo") doUndo();
  else if (a === "restore-denied") restoreDenied(id);
  else if (a === "rsel-start"){ S.rsel = new Set(); render(); }
  else if (a === "rsel-done"){ S.rsel = null; render(); }
  else if (a === "rsel-all"){ const ids = visibleReview().map(i => i.id); S.rsel = S.rsel && S.rsel.size === ids.length ? new Set() : new Set(ids); render(); }
  else if (a === "rsel-period"){ const ids = pending().filter(i => periodFor(i.date) === el.dataset.p).map(i => i.id); const all = ids.every(x => S.rsel.has(x)); ids.forEach(x => all ? S.rsel.delete(x) : S.rsel.add(x)); render(); }
  else if (a === "rsel-confirm"){ const ids = [...(S.rsel || [])]; if (!ids.length) return; S.rsel = null; confirmItems(ids); }
  else if (a === "rsel-deny"){
    const n = S.rsel ? S.rsel.size : 0; if (!n) return;
    openSheet(`<h2>Deny ${n} charge${n===1?"":"s"}?</h2><p class="muted">They won’t be added, and they won’t come back if you import or pull them again.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn danger" data-act="rsel-deny-ok">Deny ${n}</button></div>`);
  }
  else if (a === "rsel-deny-ok"){
    const ids = [...(S.rsel || [])]; S.rsel = null; closeSheet(); denyIds(ids);
  }
  else if (a === "deny-all"){
    const n = visibleReview().length; if (!n) return;
    openSheet(`<h2>Deny all ${n} charge${n===1?"":"s"}?</h2><p class="muted">None of them will be added, and they won’t come back if you import the same file again.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn danger" data-act="deny-all-confirm">Deny all ${n}</button></div>`);
  }
  else if (a === "deny-all-confirm"){
    closeSheet(); denyIds(visibleReview().map(i => i.id));
  }
  else if (a === "undup"){ const it = S.inbox.items.find(i => i.id === id); if (it){ it.status = "pending"; delete it.dupNote; render(); saveInbox(); } }
  else if (a === "dismiss-dup"){ S.inbox.items = S.inbox.items.filter(i => i.id !== id); render(); saveInbox(); }
  else if (a === "src"){ S.importSource = el.dataset.src; render(); }
  else if (a === "imp-flip"){ const r = S.imports.find(x => x.id === id); if (r){ r.flip = !r.flip; render(); } }
  else if (a === "imp-remove"){ S.imports = S.imports.filter(x => x.id !== id); render(); }
  else if (a === "imp-add"){ const r = S.imports.find(x => x.id === id); if (r) addImport(r); }
  else if (a === "range"){ S.range = el.dataset.r; render(); }
  else if (a === "save-moved") movedSheet();
  else if (a === "goals-edit") goalsSheet();
  else if (a === "paste-open") pasteSheet();
  else if (a === "paste-read") pasteRead();
  else if (a === "recon-paste") reconPaste();
  else if (a === "open-help") go("help");
  else if (a === "hmove"){ const o = homeOrder(), i = o.indexOf(el.dataset.k), j = i + +el.dataset.d; if (j >= 0 && j < o.length){ [o[i], o[j]] = [o[j], o[i]]; S.settings.homeOrder = o; store.save("settings", S.settings); render(); } }
  else if (a === "sx-csv") exportSearch("csv");
  else if (a === "sx-xlsx") exportSearch("xlsx");
  else if (a === "rp-open") rpSheet();
  else if (a === "rp-snap"){ try{ const d = await FB.db.collection("users").doc(store.cloud.uid).collection("snapshots").doc(id).get({source:"server"}); rpShow(JSON.parse(d.data().data), "the " + new Date(d.data().at).toLocaleDateString("en-US", {month:"short", day:"numeric"}) + " cloud backup"); }catch(e){ toast("Couldn’t open that backup."); } }
  else if (a === "rp-do"){ const d = el.dataset.d, per = RP && RP["p-" + d]; if (!per) return; const snap = snapUndo(); S.periods[d] = clone(per); savePeriod(d); closeSheet(); S.pIdx = null; render(); toastUndo(`The ${short(d)} paycheck was restored.`, snap); }
  else if (a === "open-charts") go("charts");
  else if (a === "cscope"){ S.cscope = el.dataset.v; render(); }
  else if (a === "why"){ const it = S.inbox.items.find(i => i.id === id); if (it) openSheet(`<h2>Why “${esc(it.fund === "personal" && it.flow > 0 ? "Refund" : (FUNDS[it.fund] || {}).label || it.fund)}”?</h2><div class="list">${whyGuess(it).map(x => `<div style="padding:10px 14px;border-top:1px solid var(--line)">${esc(x)}</div>`).join("")}</div><p class="small muted" style="margin:10px 0 0">Change anything in Settings → Tools → Your rules.</p>`); }
  else if (a === "pf"){ S.pf = {...(S.pf || {})}; const k = el.dataset.k, v = el.dataset.v; if (k === "fund") S.pf.fund = v; else S.pf[k] = S.pf[k] ? "" : v; render(); }
  else if (a === "pf-clear"){ S.pf = {}; render(); }
  else if (a === "mnote-save"){ const box = $("#mnote"); S.settings.merchantNotes = {...(S.settings.merchantNotes || {})}; const v = box.value.trim(); if (v) S.settings.merchantNotes[box.dataset.m] = v; else delete S.settings.merchantNotes[box.dataset.m]; store.save("settings", S.settings); toast(v ? "Note saved." : "Note removed."); }
  else if (a === "amz-pickcharge") amzPickChargeSheet(el.dataset.key);
  else if (a === "mday"){ S.mday = el.dataset.d || null; render(); }
  else if (a === "drive-check") verifyDriveBackup();
  else if (a === "open-settings-sync"){ S.setOpen = new Set([...(S.setOpen || []), "Sync and Google Drive backup"]); go("settings"); }
  else if (a === "rcpt-zip-open") receiptsSheet();
  else if (a === "rcpt-zip") downloadReceipts(el.dataset.f, el.dataset.t, el.dataset.l);
  else if (a === "jump") jumpSheet();
  else if (a === "jump-go") jumpGo(+el.dataset.k);
  else if (a === "sub-cancel"){ S.settings.subCanceled = {...(S.settings.subCanceled || {}), [el.dataset.n]: todayIso()}; store.save("settings", S.settings); render(); toast(`Marked ${el.dataset.n} canceled. Payday will warn you if it charges again.`); }
  else if (a === "sub-uncancel"){ delete S.settings.subCanceled[el.dataset.n]; store.save("settings", S.settings); render(); }
  else if (a === "rcpt-del"){ const f = findTx(id); if (f){ const ref = receiptRef(id); if (ref) ref.delete().catch(() => {}); delete f.t.rcpt; savePeriod(f.p); txSheet(f.t); toast("Photo removed."); } }
  else if (a === "rcpt-full"){ const src = el.getAttribute("src"); openSheet(`<h2>Receipt</h2><img src="${src}" alt="Receipt" style="width:100%;border-radius:10px">`); }
  else if (a === "textsize"){ lsSet("payday-zoom", el.dataset.z); applyZoom(); render(); }
  else if (a === "open-merge"){ S.mpick = []; go("merge"); }
  else if (a === "merge-sug"){ const xs = mergeSuggestions()[+el.dataset.i]; if (xs) applyMerge(xs.map(x => x.name), document.querySelector(`[data-merge-name="${el.dataset.i}"]`).value); }
  else if (a === "merge-picked") applyMerge(S.mpick || [], $("#m-as").value);
  else if (a === "merge-undo"){ const v = el.dataset.v, mm = S.settings.merchantMerge || {}; Object.keys(mm).forEach(k => { if (mm[k] === v) delete mm[k]; }); store.save("settings", S.settings); render(); toast("Unmerged."); }
  else if (a === "open-cattime") go("cattime");
  else if (a === "ct-by"){ S.ctBy = el.dataset.v; render(); }
  else if (a === "open-subs") go("subs");
  else if (a === "sub-ignore"){ S.settings.subIgnore = [...(S.settings.subIgnore || []), el.dataset.n]; store.save("settings", S.settings); render(); }
  else if (a === "open-starred") go("starred");
  else if (a === "unstar"){ const f = findTx(id); if (f){ delete f.t.star; savePeriod(f.p); render(); toast("Un-starred."); } }
  else if (a === "report") printReport(el.dataset.p);
  else if (a === "away-ok"){ lsSet("payday-lastseen", String(Date.now())); render(); }
  else if (a === "open-tags") go("tags");
  else if (a === "tag-open"){ S.qMode = "all"; S.q = ""; S.qf = {tag: el.dataset.g}; S.qfOpen = true; go("search"); }
  else if (a === "open-imports") go("imports");
  else if (a === "imp-undo") undoImport(id);
  else if (a === "open-compare") go("compare");
  else if (a === "view-month"){ S.month = null; go("month"); }
  else if (a === "view-paycheck") go("home");
  else if (a === "month-prev" || a === "month-next"){ const months = [...new Set(periodList().flatMap(p => (S.periods[p].txns || []).map(t => t.date.slice(0, 7))).concat([todayIso().slice(0, 7)]))].sort(); const i = months.indexOf(S.month || todayIso().slice(0, 7)); S.month = months[Math.max(0, Math.min(months.length - 1, i + (a === "month-next" ? 1 : -1)))]; render(); }
  else if (a === "tx-bulk-tag") openSheet(`<h2>Add a tag</h2><label class="field"><span>Tag</span>${tagInput("bt-tag", [])}</label><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="tx-bulk-tag-ok">Add to ${S.sel ? S.sel.size : 0}</button></div>`);
  else if (a === "tx-bulk-tag-ok"){ const tg = parseTags($("#bt-tag").value); if (!tg.length){ toast("Type a tag."); return; } closeSheet(); bulkEditTx(t => { t.tags = [...new Set([...(t.tags || []), ...tg])]; }, `Tagged #${tg.join(", #")}`); }
  else if (a === "unlock-ok"){ S.unlocked = el.dataset.p; closeSheet(); const then = JSON.parse(el.dataset.then || "{}");
    if (then.type === "edit"){ const f = findTx(then.id); if (f) txSheet(f.t); }
    else if (then.type === "select"){ S.sel = new Set(); render(); }
    else if (then.type === "health") healthFix(then.i);
    else if (then.type === "confirm"){ S.closedOk = true; confirmItems(then.ids); S.closedOk = false; } }
  else if (a === "co-open") closeoutSheet(el.dataset.p);
  else if (a === "dup-open") dupSheet();
  else if (a === "dup-do"){ closeSheet(); combinePaychecks(el.dataset.e, el.dataset.l, el.dataset.from); }
  else if (a === "co-review"){ closeSheet(); go("review"); }
  else if (a === "co-amazon"){ closeSheet(); S.qMode = "amazon-unlabeled"; S.qf = {from: el.dataset.p, to: periodEnd(el.dataset.p)}; go("search"); }
  else if (a === "co-close"){ const p = el.dataset.p; S.periods[p].closed = {at: Date.now()}; logHist({kind: "note", text: `Closed out the ${short(p)} paycheck`}); savePeriod(p); closeSheet(); render(); toast(`The ${short(p)} paycheck is closed.`); }
  else if (a === "recon-open") reconSheet(el.dataset.src, el.dataset.m);
  else if (a === "recon-check") reconCheck();
  else if (a === "recon-use"){ $("#rc-src").value = el.dataset.src; $("#rc-detail").innerHTML = ""; reconCheck(); }
  else if (a === "recon-send"){
    const x = S.reconSend; if (!x || !x.items.length) return;
    const r = {id: uid(), name: x.name, state: "parsing", flip: false, items: x.items, src: x.src, range: x.range};
    S.imports.unshift(r); addImport(r); S.reconSend = null;
    const b = el; if (b) { b.disabled = true; b.textContent = "Sent to Review"; }
    toast(r.msg);
  }
  else if (a === "recon-snooze"){ S.settings.reconSnooze = el.dataset.m; store.save("settings", S.settings); render(); toast("Skipped for this month."); }
  else if (a === "open-health") go("health");
  else if (a === "health-fix"){ const x = healthIssues()[+el.dataset.i]; if (x && x.kind !== "date" && x.kind !== "big" && (isClosed(x.p) || (x.kind === "wrongp" && isClosed(periodFor(x.t.date))))) closedGuard(isClosed(x.p) ? x.p : periodFor(x.t.date), {type: "health", i: +el.dataset.i}); else healthFix(+el.dataset.i); }
  else if (a === "health-ok"){ S.settings.healthIgnore = [...(S.settings.healthIgnore || []), el.dataset.k].slice(-500); store.save("settings", S.settings); render(); }
  else if (a === "ss-use"){ const x = (S.settings.savedSearches || [])[+el.dataset.i]; if (x){ S.q = x.q || ""; S.qMode = x.mode || "all"; S.qf = {...(x.qf || {})}; S.qfOpen = Object.values(S.qf).some(Boolean); render(); } }
  else if (a === "ss-del"){ S.settings.savedSearches.splice(+el.dataset.i, 1); store.save("settings", S.settings); render(); }
  else if (a === "ss-save") openSheet(`<h2>Save this search</h2><label class="field"><span>Name</span><input class="input" id="ss-name" placeholder="e.g. Amazon card over $50"></label><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="ss-save-ok">Save</button></div>`);
  else if (a === "ss-save-ok"){ const n = $("#ss-name").value.trim(); if (!n){ toast("Give it a name."); return; } S.settings.savedSearches = [...(S.settings.savedSearches || []), {id: uid(), name: n, q: S.q || "", mode: S.qMode || "all", qf: {...(S.qf || {})}}]; store.save("settings", S.settings); closeSheet(); render(); toast("Saved search added."); }
  else if (a === "open-year") go("year");
  else if (a === "open-cats") go("cats");
  else if (a === "year-export") exportYear(el.dataset.y);
  else if (a === "cat-add"){ S.settings.cats = [...(S.settings.cats || []), {name: "New category " + ((S.settings.cats || []).length + 1), words: []}]; saveCats(); render(); }
  else if (a === "cat-del"){ const c = (S.settings.cats || [])[+el.dataset.i]; if (c){ S.settings.cats.splice(+el.dataset.i, 1); renameCategoryEverywhere(c.name, undefined); saveCats(); render(); toast("Category deleted. Its charges go back to Payday’s guess."); } }
  else if (a === "qf-clear"){ S.qf = {}; render(); }
  else if (a === "open-history") go("history");
  else if (a === "open-merges") go("merges");
  else if (a === "hist-undo") undoHist(id);
  else if (a === "merchant") merchantSheet(el.dataset.q, el.dataset.o);
  else if (a === "merge-revive"){ const m = (S.inbox.merges || [])[+el.dataset.i]; if (m){ const it = {id: uid(), fp: hash("revived|" + uid()), src: m.hidden.src, date: m.hidden.date, desc: m.hidden.desc, orig: m.hidden.orig, flow: m.hidden.flow, status: "pending"}; it.fund = suggest(it); S.inbox.items.push(it); saveInbox(); render(); toast("Sent to Review."); } }
  else if (a === "gexp"){ S.rexp = S.rexp || new Set(); const k = el.dataset.k; S.rexp.has(k) ? S.rexp.delete(k) : S.rexp.add(k); render(); }
  else if (a === "gpick"){ const ids = el.dataset.ids.split(","); S.inbox.items.forEach(i => { if (ids.includes(i.id)) i.fund = el.dataset.fund; }); render(); saveInbox(); }
  else if (a === "gconfirm") confirmItems(el.dataset.ids.split(","));
  else if (a === "gdeny") denyIds(el.dataset.ids.split(","));
  else if (a === "compact-toggle"){ try{ localStorage.setItem("payday-compact", isCompact() ? "0" : "1"); }catch(_){} render(); }
  else if (a === "whatsnew") whatsNewSheet();
  else if (a === "open-rules") go("rules");
  else if (a === "rule-del"){ ruleSet(el.dataset.t, el.dataset.k, null); render(); toast("Rule deleted."); }
  else if (a === "xlsx-open") xlsxSheet();
  else if (a === "xlsx-go") exportXlsx(el.dataset.which);
  else if (a === "goals-save"){
    const goals = [...document.querySelectorAll("#g-rows .goal-row")].map(r => ({id: r.dataset.gid, name: r.querySelector('[data-g=name]').value.trim(), target: r2(Math.abs(parseAmt(r.querySelector('[data-g=target]').value)))})).filter(g => g.name || g.target);
    if (goals.some(g => !g.name || !(g.target > 0))){ toast("Give each goal a name and a target amount."); return; }
    const bal = r2(parseAmt($("#g-bal").value));
    S.settings.goals = goals;
    if (!isNaN(bal) && Math.abs(bal - savingsPool()) > 0.004) S.settings.savBal = {amount: Math.max(0, bal), date: todayIso()};
    else if (!S.settings.savBal && !isNaN(bal)) S.settings.savBal = {amount: Math.max(0, bal), date: todayIso()};
    store.save("settings", S.settings); closeSheet(); render(); toast(goals.length ? "Goals saved." : "Goals removed.");
  }
  else if (a === "fund-list"){ if (el.dataset.f) fundSheet(el.dataset.f); }
  else if (a === "fund-review"){ closeSheet(); go("review"); }
  else if (a === "open-search"){ S.qMode = S.qMode || "amazon"; go("search"); }
  else if (a === "q-mode"){ S.qMode = el.dataset.m; render(); }
  else if (a === "amz-pick"){ const [k, p, i] = el.dataset.k.split("|"); amzPickSheet(k, p, i); }
  else if (a === "amz-link"){ const [k, , i] = el.dataset.k.split("|"); const c = amzCharges().find(x => x.kind === k && x.ref.id === i); if (c){ amzLink(c, el.dataset.key); closeSheet(); render(); toast("Linked."); } }
  else if (a === "amz-unlink"){ const [k, , i] = el.dataset.k.split("|"); const c = amzCharges().find(x => x.kind === k && x.ref.id === i); if (c){ const sh = amzFind(c.ref.amz); if (sh && c.ref.details === amzLabel(sh)) delete c.ref.details; delete c.ref.amz; c.kind === "tx" ? savePeriod(c.p) : saveInbox(); render(); toast("Unlinked."); } }
  else if (a === "amz-paste") amzPasteSheet();
  else if (a === "amz-paste-ok"){
    const ships = amzParseText($("#amzPaste").value || "");
    if (!ships.length){ toast("No orders found in that text. Copy the whole Your Orders page, including the “Order placed” and “Order #” parts."); return; }
    const n = await amzMerge(ships); closeSheet(); render();
    toast(`${ships.length} order${ships.length===1?"":"s"} added. ${n} charge${n===1?"":"s"} linked automatically.`);
  }
  else if (a === "amz-auto"){ const n = amzAutoLink(); render(); toast(n ? `${n} more charge${n===1?"":"s"} linked.` : "No new exact matches. Use Pick an order on the rest."); }
  else if (a === "save-moved-ok"){
    const amt = r2(Math.abs(parseAmt($("#m-amt").value))), date = $("#m-date").value, note = $("#m-note").value.trim();
    if (!(amt > 0)){ toast("Enter how much you moved."); return; }
    const p = periodFor(date || todayIso()); if (!p){ toast("Add a paycheck first."); return; }
    const t = {id: uid(), date: date || todayIso(), desc: "Moved to savings", amount: amt, fund: "savings", src: "manual"}; if (note) t.details = note;
    (S.periods[p].txns = S.periods[p].txns || []).push(t);
    logSavingsMove(t);
    closeSheet(); render(); await Promise.all([savePeriod(p), store.save("settings", S.settings)]); toast(`${money(amt)} counted as moved to savings.`);
  }
  else if (a === "save-settings"){
    const g = sel => parseFloat($(sel).value);
    const ss = $("#s-savestart") ? $("#s-savestart").value : null;
    const vals = {personalPct: g("#s-personal")/100, savingsPct: g("#s-savings")/100, gasBudget: g("#s-gas"), debtPct: g("#s-debt")/100, extraSavingsPct: g("#s-extra")/100, extraGasPct: g("#s-extragas")/100};
    if (Object.values(vals).some(v => isNaN(v) || v < 0)){ toast("Use numbers only, like 43.98."); return; }
    if (vals.extraSavingsPct + vals.extraGasPct > 1){ toast("Extra income to savings and gas can’t add up to more than 100%."); return; }
    S.settings = {...S.settings, ...vals, ...(ss ? {savingsStart: ss} : {}), selfName: ($("#s-selfname") ? $("#s-selfname").value.trim() : S.settings.selfName), leftoverSavePct: $("#s-leftsave") ? Math.min(1, Math.max(0, (parseFloat($("#s-leftsave").value) || 0) / 100)) : S.settings.leftoverSavePct, kind:"settings"}; store.save("settings", S.settings); render(); toast("Split saved. Every paycheck uses it.");
  }
  else if (a === "export") exportCSV();
  else if (a === "edit-item"){ const it = S.inbox.items.find(i => i.id === id); if (it) itemSheet(it); }
  else if (a === "save-item"){
    const it = S.inbox.items.find(i => i.id === id); if (!it) return;
    const desc = $("#i-desc").value.trim(), date = $("#i-date").value;
    { const c = $("#i-cat") ? $("#i-cat").value : ""; if (c) it.cat = c; else delete it.cat; }
    { const tg = parseTags($("#i-tags") ? $("#i-tags").value : ""); if (tg.length) it.tags = tg; else delete it.tags; }
    let details = $("#i-details").value.trim();
    const dir = (($("#i-dir [aria-pressed=true]") || {}).dataset || {}).pickd || (it.flow < 0 ? "out" : "in");
    const amt = r2(Math.abs(parseAmt($("#i-amt").value)));
    if (!(amt > 0)){ toast("Enter the amount that counts for you."); return; }
    if (!it.orig) it.orig = it.desc;
    if (it.bank === undefined) it.bank = it.flow;
    const bankAbs = Math.abs(it.bank), wasOut = it.flow < 0;
    it.flow = dir === "out" ? -amt : amt;
    if (wasOut !== (it.flow < 0)) it.fund = suggest(it);
    if (Math.abs(amt - bankAbs) > 0.004 && !details) details = `Your share of ${money(bankAbs)}`;
    const k2 = norm(it.orig);
    if (k2){
      S.rules.split = S.rules.split || {}; S.rules.dir = S.rules.dir || {};
      if ($("#i-split").checked && bankAbs > 0 && Math.abs(amt - bankAbs) > 0.004) S.rules.split[k2] = Math.round(amt / bankAbs * 10000) / 10000; else if (!$("#i-split").checked) delete S.rules.split[k2];
      if ($("#i-dirrule").checked) S.rules.dir[k2] = dir; else delete S.rules.dir[k2];
    }
    it.desc = desc || it.orig; if (details) it.details = details; else delete it.details; if (date) it.date = date;
    const k = norm(it.orig);
    if (k){
      S.rules.names = S.rules.names || {};
      if ($("#i-always").checked && it.desc !== it.orig) S.rules.names[k] = it.desc; else if (!$("#i-always").checked) delete S.rules.names[k];
      store.save("rules", S.rules);
      if ($("#i-renameall") && $("#i-renameall").checked && it.desc !== it.orig){ let n = 0; S.inbox.items.forEach(x => { if (x.status === "pending" && x.id !== it.id && norm(x.orig || x.desc) === k){ if (!x.orig) x.orig = x.desc; x.desc = it.desc; n++; } }); if (n) setTimeout(() => toast(`Renamed ${n + 1} charges to “${it.desc}”.`), 300); }
    }
    closeSheet(); render(); saveInbox(); toast("Saved.");
  }
  else if (a === "fb-save"){
    const cfg = parseConfig($("#fb-cfg").value);
    if (!cfg){ toast("That doesn’t look like the Firebase setup. Copy the whole firebaseConfig block."); return; }
    lsSet("payday-fb", JSON.stringify(cfg)); initFirebase(); render(); toast("Saved. Now sign in with Google.");
  }
  else if (a === "fb-signin") signIn();
  else if (a === "fb-signout"){ if (FB.auth) FB.auth.signOut(); }
  else if (a === "fb-remove"){ if (FB.auth && FB.user) FB.auth.signOut(); lsSet("payday-fb", null); lsSet("payday-linked", null); toast("Sync setup removed. Reload the app to finish."); render(); }
  else if (a === "fb-link"){
    const link = deviceLink();
    try{ await navigator.clipboard.writeText(link); toast("Link copied. Send it to your other device and open it there."); }
    catch(_){ openSheet(`<h2>Link for your other device</h2><p class="muted">Copy this and open it on your other device.</p><textarea class="input" readonly>${esc(link)}</textarea><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-act="close">Done</button></div>`); }
  }
  else if (a === "drive-now") driveBackup();
  else if (a === "lb-now"){ await lbPublish(true); const m = LB.diag || "LifeBud summary updated."; if (m.length < 50) toast(m); else openSheet(`<h2>LifeBud summary</h2><p class="muted">${esc(m)}</p><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-act="close">Done</button></div>`); }
  else if (a === "lb-code"){
    toast("Getting a LifeBud code…");
    const r = await lbCode(), code = r.code;
    if (!code){ openSheet(`<h2>LifeBud code</h2><p class="muted">${esc(r.err)}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">OK</button></div>`); }
    else { await lbPublish(true);
      try{ await navigator.clipboard.writeText(code); toast("Code copied. Paste it in LifeBud > Settings > Payday within the hour."); }
      catch(_){ openSheet(`<h2>LifeBud code</h2><p class="muted">Paste this in LifeBud under Settings > Payday within the next hour. It only lets LifeBud read the summary, and works once.</p><textarea class="input" readonly>${esc(code)}</textarea><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-act="close">Done</button></div>`); } }
  }
  else if (a === "drive-on"){ lsSet("payday-drive", "on"); render(); }
  else if (a === "drive-off"){ lsSet("payday-drive", "off"); render(); }
  else if (a === "snaps") loadCloudSnaps();
  else if (a === "snap-restore") restoreCloudSnap(id);
  else if (a === "do-restore-cloud") restoreCloudConfirm();
  else if (a === "backup") backupData();
  else if (a === "do-restore") doRestore();
  else if (a === "plaid-connect") plaidConnect();
  else if (a === "plaid-relogin") plaidConnect(id);
  else if (a === "plaid-refresh") plaidLoad(true);
  else if (a === "plaid-pull") plaidPull();
  else if (a === "pull-results") pullSheet();
  else if (a === "home-pull"){
    PL.pick = null; // always the current paycheck from here
    if (FB.user) plaidPull();
    else if (FB.auth){ toast("Sign in with Google first. Then the pull starts."); signIn().then(() => { if (FB.user) setTimeout(plaidPull, 800); }); }
    else toast("Turn on sync in Settings first. Your bank server needs to know it’s you.");
  }
  else if (a === "pull-force") pullForce(+el.dataset.i);
  else if (a === "pull-review"){ closeSheet(); go("review"); }
  else if (a === "plaid-remove"){
    const it = (PL.items || []).find(x => x.itemId === id); if (!it) return;
    openSheet(`<h2>Remove ${esc(it.institution)}?</h2><p class="muted">This disconnects it from Plaid. Charges you’ve already imported stay put.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-act="close">Cancel</button><button class="btn danger" data-act="plaid-remove-confirm" data-id="${esc(id)}">Remove</button></div>`);
  }
  else if (a === "plaid-remove-confirm"){ closeSheet(); plaidSet("Removing…"); try{ await plaidCall("remove", {itemId: id}); PL.items = null; await plaidLoad(); toast("Removed."); }catch(e){ plaidSet("", e.message); } }
  else if (a === "gh-push") pushUpdate();
  else if (a === "gh-refresh") refreshApp();
  else if (a === "install"){ if (installEvt){ installEvt.prompt(); installEvt = null; } }
  else if (a === "clear-rules"){ S.rules = {map:{}}; store.save("rules", S.rules); render(); toast("Learned merchants cleared."); }
  else if (a === "theme"){ const t = el.dataset.t; if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; try{ localStorage.setItem("payday-theme", t); }catch(_){} render(); }
});
document.addEventListener("input", e => {
  if (e.target.id === "hq"){ S.hq = e.target.value; const q = S.hq.trim().toLowerCase(); $("#hlist").innerHTML = helpList(HELP.filter(([t, b]) => !q || (t + " " + b).toLowerCase().includes(q))); }
  if (e.target.id === "setq"){ S.setq = e.target.value; enhanceSettings(); }
  if (e.target.id === "jq"){ S.jsel = 0; $("#jres").innerHTML = jumpResults(e.target.value); }
  if (e.target.id === "mq"){ S.mq = e.target.value; const pos = e.target.selectionStart; render(); const q = $("#mq"); if (q){ q.focus(); q.setSelectionRange(pos, pos); } }
  if (e.target.id === "t-desc") fillFromMerchant();
  if (e.target.id === "rc-month" && e.target.value){ const m = e.target.value, d = toD(m + "-01"); d.setMonth(d.getMonth() + 1); d.setDate(0); $("#rc-from").value = m + "-01"; $("#rc-to").value = iso(d); } if (e.target.id === "gh-repo" || e.target.id === "gh-token") ghRead(); if (e.target.id === "q"){ S.q = e.target.value; $("#qres").innerHTML = searchResults(); } });
document.addEventListener("change", e => {
  if (e.target.dataset && e.target.dataset.hshow){ S.settings.homeHide = {...(S.settings.homeHide || {}), [e.target.dataset.hshow]: !e.target.checked}; store.save("settings", S.settings); toast("Saved."); return; }
  if (e.target.dataset && e.target.dataset.act === "tabslot"){ const t = ((S.settings.tabs) || DEFAULT_TABS).slice(); t[+e.target.dataset.i] = e.target.value; S.settings.tabs = t; store.save("settings", S.settings); renderTabs(); toast("Bottom bar updated."); return; }
  if (e.target.id === "rpIn" && e.target.files.length){ const f = e.target.files[0]; e.target.value = ""; f.text().then(t => { try{ const data = JSON.parse(t.replace(/^\uFEFF/, "")); const docs = data && data.docs ? data.docs : data; if (!docs || !Object.keys(docs).some(k => k.startsWith("p-"))) throw 0; rpShow(docs, f.name); }catch(_){ toast("That isn’t a Payday backup file."); } }); return; }
  if (e.target.dataset && e.target.dataset.act === "chart-pick"){ S.chart = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "pf-cat"){ S.pf = {...(S.pf || {}), cat: e.target.value}; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "pf-tag"){ S.pf = {...(S.pf || {}), tag: e.target.value}; render(); return; }
  if (e.target.id === "rc-file" && e.target.files.length){ reconFile(e.target.files[0]); e.target.value = ""; return; }
  if (e.target.id === "rcptIn" && e.target.files.length){ attachReceipt(e.target.dataset.id, e.target.files[0]); e.target.value = ""; return; }
  if (e.target.dataset && e.target.dataset.act === "ct-cat"){ S.ctCat = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.mpick !== undefined){ const n = e.target.dataset.mpick; S.mpick = S.mpick || []; if (e.target.checked){ if (!S.mpick.includes(n)) S.mpick.push(n); } else S.mpick = S.mpick.filter(x => x !== n); const b = document.querySelector("[data-act=merge-picked]"); if (b) b.textContent = `Merge ${S.mpick.length || ""} picked`; if (S.mpick.length && !$("#m-as").value) $("#m-as").value = S.mpick[0]; return; }
  if (e.target.dataset && e.target.dataset.act === "rsort"){ S.rsort = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "rsrc"){ S.rsrc = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "cmp-a"){ S.cmpA = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "cmp-b"){ S.cmpB = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.qf !== undefined){ S.qf = {...(S.qf || {}), [e.target.dataset.qf]: e.target.value.trim()}; S.qfOpen = true; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "year-pick"){ S.year = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.catI !== undefined){
    const i = +e.target.dataset.catI, c = (S.settings.cats || [])[i]; if (!c) return;
    if (e.target.dataset.catF === "name"){ const nn = e.target.value.trim(); if (!nn){ toast("A category needs a name."); return; } if (allCategories().includes(nn) && nn !== c.name){ toast("There’s already a category with that name."); return; } renameCategoryEverywhere(c.name, nn); c.name = nn; }
    else c.words = e.target.value.split(",").map(w => w.trim().toLowerCase()).filter(Boolean);
    saveCats(); toast("Saved."); return;
  }
  if (e.target.dataset && e.target.dataset.catren !== undefined){ S.settings.catRename = {...(S.settings.catRename || {}), [e.target.dataset.catren]: e.target.value.trim() || e.target.dataset.catren}; if (S.settings.catRename[e.target.dataset.catren] === e.target.dataset.catren) delete S.settings.catRename[e.target.dataset.catren]; saveCats(); toast("Saved."); return; }
  if (e.target.dataset && ["tx-bulk-fund","tx-bulk-cat","tx-bulk-move"].includes(e.target.dataset.act)){
    const v = e.target.value; if (!v) return;
    if (e.target.dataset.act === "tx-bulk-fund") bulkEditTx(t => { t.fund = v; }, `Fund set to ${FUNDS[v].label}`);
    else if (e.target.dataset.act === "tx-bulk-cat") bulkEditTx(t => { if (v === "__auto") delete t.cat; else t.cat = v; }, v === "__auto" ? "Category set to automatic" : `Category set to ${catName(v)}`);
    else bulkEditTx(t => { t.pinP = v; return v; }, `Moved to the ${short(v)} paycheck`);
    return;
  }
  if (e.target.dataset && e.target.dataset.act === "cpick"){ const it = S.inbox.items.find(i => i.id === e.target.dataset.id); if (it){ it.fund = e.target.value; render(); saveInbox(); } return; }
  if (e.target.dataset && e.target.dataset.act === "gcpick"){ if (!e.target.value) return; const ids = e.target.dataset.ids.split(","); S.inbox.items.forEach(i => { if (ids.includes(i.id)) i.fund = e.target.value; }); render(); saveInbox(); return; }
  if (e.target.dataset && e.target.dataset.rselg !== undefined && S.rsel){ e.target.dataset.rselg.split(",").forEach(id => e.target.checked ? S.rsel.add(id) : S.rsel.delete(id)); render(); return; }
  if (e.target.dataset && e.target.dataset.ruleT){
    const t = e.target.dataset.ruleT, k = e.target.dataset.ruleK; let v = e.target.value;
    if (t === "split"){ const n = parseFloat(v); if (!(n > 0 && n <= 100)){ toast("Use a percent from 1 to 100."); return; } v = Math.round(n * 100) / 10000; }
    if (t === "names" && !v.trim()){ toast("A rename can’t be empty. Use ✕ to delete it."); return; }
    ruleSet(t, k, typeof v === "string" ? v.trim() : v); toast("Rule updated."); return;
  }
  if (e.target.dataset && e.target.dataset.rsel !== undefined && S.rsel){ const id = e.target.dataset.rsel; e.target.checked ? S.rsel.add(id) : S.rsel.delete(id); render(); return; }
  if (e.target.dataset && e.target.dataset.act === "rsel-set" && S.rsel){
    const want = e.target.value; if (!want) return;
    let changed = 0, skipped = 0;
    for (const it of S.inbox.items) if (S.rsel.has(it.id)){
      const out = it.flow < 0, f = want === "refund" ? "personal" : want;
      const ok = want === "skip" || (out ? ["personal","gas","debt","savings"].includes(want) : ["income","refund"].includes(want));
      if (ok){ it.fund = f; changed++; } else skipped++;
    }
    render(); saveInbox();
    toast(`${changed} set to ${e.target.selectedOptions[0].text}.` + (skipped ? ` ${skipped} skipped because ${skipped === 1 ? "it’s" : "they’re"} ${want === "income" || want === "refund" ? "a charge, not money in" : "money in, not a charge"}.` : ""));
    return;
  }
  if (e.target.id === "amzIn" && e.target.files.length){ amzImport(e.target.files[0]); e.target.value = ""; return; }
  if (e.target.dataset && e.target.dataset.label){ saveLabel(e.target.dataset.label, e.target.value); return; }
  if (e.target.id === "plaid-url"){ S.settings = {...S.settings, plaidUrl: e.target.value.trim(), kind:"settings"}; store.save("settings", S.settings); PL.items = null; PL.err = ""; render(); plaidAutoLoad(); return; }
  if (e.target.dataset && e.target.dataset.act === "plaid-period"){ PL.pick = e.target.value; render(); return; }
  if (e.target.dataset && e.target.dataset.act === "plaid-map"){ S.settings = {...S.settings, plaidMap: {...(S.settings.plaidMap || {}), [e.target.dataset.id]: e.target.value}, kind:"settings"}; store.save("settings", S.settings); toast("Got it."); return; }
  if (e.target.id === "gh-repo"){ ghSet({repo: e.target.value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "")}); return; }
  if (e.target.id === "gh-token"){ ghSet({token: e.target.value.trim()}); return; }
  if (e.target.id === "updateIn" && e.target.files.length){ prepareUpdate(e.target.files[0]); e.target.value = ""; return; }
  if (e.target.id === "restoreIn" && e.target.files.length){ readBackup(e.target.files[0]); e.target.value = ""; return; }
  if (e.target.id === "fileIn" && e.target.files.length){ handleFiles([...e.target.files]); e.target.value = ""; }
  const s = e.target.closest("[data-act=imp-src]"); if (s){ const r = S.imports.find(x => x.id === s.dataset.id); if (r){ r.src = s.value; if (r.sig){ S.settings.formats = {...(S.settings.formats || {}), [r.sig]: s.value}; store.save("settings", S.settings); toast(`Got it. Files like this will be marked ${SOURCES[s.value]} from now on.`); } } }
});
document.addEventListener("dragover", e => { const d = e.target.closest && e.target.closest("#drop"); if (d){ e.preventDefault(); d.classList.add("over"); } });
document.addEventListener("dragleave", e => { const d = e.target.closest && e.target.closest("#drop"); if (d) d.classList.remove("over"); });
document.addEventListener("drop", e => { const d = e.target.closest && e.target.closest("#drop"); if (d){ e.preventDefault(); d.classList.remove("over"); if (e.dataTransfer.files.length) handleFiles([...e.dataTransfer.files]); } });
function reviewCards(){ return [...document.querySelectorAll("#main article.rv[data-rid]")]; }
function applyRFocus(scroll){
  const cards = reviewCards(); if (!cards.length){ S.rfoc = 0; return; }
  S.rfoc = Math.max(0, Math.min(S.rfoc || 0, cards.length - 1));
  cards.forEach((c, i) => c.classList.toggle("kfocus", i === S.rfoc && !!S.kbd));
  if (scroll && S.kbd) cards[S.rfoc].scrollIntoView({block: "nearest", behavior: "smooth"});
}
function reviewKey(e){
  if (S.view !== "review" || $("#sheetRoot").innerHTML || e.ctrlKey || e.metaKey || e.altKey) return false;
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  if (/INPUT|TEXTAREA|SELECT/.test(tag)) return false;
  const k = e.key.toLowerCase(), cards = reviewCards();
  if ((k === "enter" || k === " ") && /^(BUTTON|A|SUMMARY)$/.test(tag)) return false;
  if (k === "u" && UNDO){ doUndo(); return true; }
  if (!cards.length) return false;
  const move = d => { if (!S.kbd){ S.kbd = true; applyRFocus(true); return; } S.rfoc = (S.rfoc || 0) + d; applyRFocus(true); };
  if (k === "arrowdown" || k === "j"){ move(1); return true; }
  if (k === "arrowup" || k === "k"){ move(-1); return true; }
  if (!S.kbd){ S.kbd = true; applyRFocus(true); }
  const card = cards[Math.max(0, Math.min(S.rfoc || 0, cards.length - 1))];
  const id = card.dataset.rid, ids = card.dataset.gids ? card.dataset.gids.split(",") : [id], it = S.inbox.items.find(i => i.id === id); if (!it) return false;
  if (k === "c" || k === "enter"){ confirmItems(ids); return true; }
  if (k === "d" || k === "delete"){ ids.length > 1 ? denyIds(ids) : denyItem(id); return true; }
  if (k === "e"){ if (card.dataset.gk){ S.rexp = S.rexp || new Set(); S.rexp.add(card.dataset.gk); render(); } else itemSheet(it); return true; }
  if (k === " " && S.rsel){ const on = !ids.every(x => S.rsel.has(x)); ids.forEach(x => on ? S.rsel.add(x) : S.rsel.delete(x)); render(); return true; }
  const map = {p:"personal", g:"gas", b:"debt", s:"savings", i:"income", f:"personal", y:"paycheck", x:"skip"}, f = map[k];
  if (f){
    const ok = it.flow < 0 ? ["personal","gas","debt","savings","skip"].includes(f) && k !== "f" : ["income","paycheck","personal","skip"].includes(f) && k !== "p";
    if (!ok){ toast(it.flow < 0 ? "That option is for money coming in." : "That option is for charges. Use F for a refund."); return true; }
    S.inbox.items.forEach(i => { if (ids.includes(i.id)) i.fund = f; }); render(); saveInbox(); return true;
  }
  return false;
}
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"){ e.preventDefault(); jumpSheet(); return; }
  if (document.activeElement && document.activeElement.id === "jq"){
    if (e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); S.jsel = Math.max(0, Math.min((S.jlist || []).length - 1, (S.jsel || 0) + (e.key === "ArrowDown" ? 1 : -1))); $("#jres").innerHTML = jumpResults($("#jq").value); return; }
    if (e.key === "Enter"){ e.preventDefault(); jumpGo(S.jsel || 0); return; }
  }
  if (e.key === "Enter" && e.target.matches && e.target.matches("h2[data-fold]")){ e.target.click(); return; }
  if (reviewKey(e)){ e.preventDefault(); return; }
  if (e.key === "Enter" && e.target.dataset && e.target.dataset.label){ e.target.blur(); return; }
  if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.act === "fund-list"){ e.preventDefault(); e.target.click(); return; } if (e.key === "Escape") closeSheet(); });
$("#fab").addEventListener("click", () => txSheet(null));

