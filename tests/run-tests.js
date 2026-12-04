// Payday tests. Run from a computer with Node 18+:   node tests/run-tests.js
// Loads the app's own code from index.html (no browser needed) and checks the money math.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");

const code = ["app.js", "lblink.js", "plan.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n;\n");

// A do-nothing stand-in for the browser: every property and call just returns another stand-in.
const dummy = () => new Proxy(function(){}, {
  get: (t, k) => k === Symbol.toPrimitive ? (() => "") : k === "then" ? undefined : k === "length" ? 0 : k === Symbol.iterator ? function*(){} : dummy(),
  set: () => true, apply: () => dummy(), construct: () => dummy(), has: () => true,
});
const store = {};
const ctx = {
  console, Math, Date, JSON, Intl, Promise, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: dummy(), navigator: dummy(), location: { search: "", href: "http://x/", pathname: "/", origin: "http://x", hostname: "x", hash: "" },
  history: dummy(), matchMedia: () => ({ matches: false, addEventListener(){} }), addEventListener(){}, removeEventListener(){},
  fetch: () => Promise.reject(new Error("offline")), crypto: require("crypto").webcrypto, TextEncoder, TextDecoder, URL, URLSearchParams, Blob: function(){}, FormData: function(){},
  caches: dummy(), firebase: undefined, pdfjsLib: undefined, JSZip: undefined, Event: function(){}, CustomEvent: function(){}, requestAnimationFrame: () => 0,
};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(code + `
;globalThis.__api = {balLine, acctValue, acctBasis, FB, store, plaidLoad, lbPublish, lbBalMeta, cacheBalances, PL, pendingForPaycheck, pullForce, pendingAuto, closeoutInfo, parseActivityText, guessPasteSrc, addImport, applyDocs, lbSummary, lbSummary, lbCode, lbAccounts, S, calc, periodList, todayIso, addDays, r2, parseQuery, billDates, billPaid, safeInfo, debtSim, sinkShare, whatIf, noSpendInfo, biggestChange, netWorth, gasStats, icsText, plan, addMonthsIso, paychecksUntil, watchArrived, parseStub, cardCycle, dupGroups, unusualCharges, ruleReach, moneyInMatches, recapData, taxData, roundUps, norm, sureFund, checkinData, checkinDue, forecastInfo, upcomingPaychecks, parseBankText, debtBal, challengeInfo, suggestedLimits, tagSpent, weekSpent, monthlyNeed, cycleDate, nearPaycheck, usualFor, dupPaychecks, combinePaychecks, confirmItemsRun, nextPayday, periodEnd, periodList, logSavingsMove, lbMoves, LB};`, ctx, { filename: "app.js+plan.js" });
const A = ctx.__api;

let pass = 0, fail = 0;
function eq(name, got, want){
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log("✗ " + name + "\n    got:  " + JSON.stringify(got) + "\n    want: " + JSON.stringify(want)); }
}
function near(name, got, want, tol = 0.011){ if (Math.abs(got - want) <= tol) pass++; else { fail++; console.log(`✗ ${name}: got ${got}, want ${want}`); } }

// ---------- sample data ----------
function reset(today){
  const S = A.S;
  S.settings = { personalPct: 0.44, savingsPct: 0.46, debtPct: 0.05, gasBudget: 60, extraSavingsPct: 0.5, extraGasPct: 0, leftoverFrom: "2026-10-16", leftoverSavePct: 0.5, selfName: "Me" };
  S.periods = {}; S.inbox = { items: [], seen: [] }; S.rules = { map: {} }; S.plan = undefined;
  ctx.Date = class extends Date { constructor(...a){ super(...(a.length ? a : [today + "T12:00:00"])); } static now(){ return new Date(today + "T12:00:00").getTime(); } };
}
const tx = (date, amount, fund = "personal", desc = "Store") => ({ id: Math.random().toString(36).slice(2), date, amount, fund, desc });

// ---------- calc: the split, carryover and leftover ----------
reset("2026-11-08");
A.S.periods["2026-10-02"] = { date: "2026-10-02", amount: 1000, txns: [tx("2026-10-05", 500)] };            // 440 budget, overspent by 60
A.S.periods["2026-10-16"] = { date: "2026-10-16", amount: 1000, txns: [tx("2026-10-20", 280)] };            // 440 - 60 carried - 280 = 100 left
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-01", 50), tx("2026-11-02", 20, "gas")] };
let c = A.calc("2026-10-02");
eq("personal budget is 44% of pay", c.personalBudget, 440);
eq("overspent first paycheck", c.personalLeft, -60);
c = A.calc("2026-10-16");
eq("overspending carries in", c.carry, 60);
eq("left after carry", c.personalLeft, 100);
c = A.calc("2026-10-30");
eq("half of leftover rolls in (as negative carry)", c.carry, -50);
eq("other half goes to savings", c.leftoverSave, 50);
eq("savings = 46% + leftover half", c.savings, 510);
eq("personal left with rollover", c.personalLeft, 440 + 50 - 50);
eq("gas left", c.gasLeft, 40);

// ---------- dates ----------
eq("month add clamps to month end", A.addMonthsIso("2026-01-31", 1), "2026-02-28");
eq("monthly bill keeps its day after a short month", A.billDates({ due: "2026-01-31", freq: "monthly" }, "2026-03-01", "2026-03-31"), ["2026-03-31"]);
eq("every-2-weeks bill dates", A.billDates({ due: "2026-11-01", freq: "biweekly" }, "2026-11-01", "2026-11-30"), ["2026-11-01", "2026-11-15", "2026-11-29"]);
eq("one-time bill only once", A.billDates({ due: "2026-11-10", freq: "once" }, "2026-11-01", "2027-11-30"), ["2026-11-10"]);

// ---------- safe to spend ----------
reset("2026-11-08");
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-01", 100), tx("2026-11-07", 39.5, "personal", "VERIZON WIRELESS")] };
A.plan().bills = [
  { id: "b1", name: "Phone", amount: 40, freq: "monthly", due: "2026-11-07", fund: "personal", match: "verizon" }, // already paid (charge on Nov 7)
  { id: "b2", name: "Spotify", amount: 12, freq: "monthly", due: "2026-11-10", fund: "personal" },                   // due, not paid
  { id: "b3", name: "Car loan", amount: 200, freq: "monthly", due: "2026-11-11", fund: "other" },                     // not from Personal
];
eq("bill matched to its charge counts as paid", A.billPaid(A.plan().bills[0], "2026-11-07"), true);
eq("bill without a charge is unpaid", A.billPaid(A.plan().bills[1], "2026-11-10"), false);
let si = A.safeInfo();
eq("only unpaid Personal bills before payday count", si.billsDue, 12);
eq("safe = left - bills", si.safe, A.r2(440 - 139.5 - 12));
eq("days left counts today", si.daysLeft, 5);           // Nov 8..12
near("per day", si.perDay, A.r2((440 - 139.5 - 12) / 5));
// pace: day 10 of 14, should have spent 440*10/14 = 314.29 by now; spent 139.5 → under pace
near("pace: under by", si.diff, 440 * 10 / 14 - 139.5);

// yearly costs count against Personal until set aside
A.plan().sinks = [{ id: "s1", name: "Registration", amount: 120, due: "2026-12-20", freq: "yearly", saved: 0 }];
eq("paychecks until Dec 20 from Nov 8 (this one + Nov 13 + Nov 27 + Dec 11)", A.paychecksUntil("2026-12-20"), 4);
eq("share per paycheck", A.sinkShare(A.plan().sinks[0], "2026-10-30"), 30);
eq("safe includes yearly share", A.safeInfo().sinksDue, 30);
A.plan().sinks[0].setFor = "2026-10-30";
eq("set aside this paycheck = no longer counted", A.safeInfo().sinksDue, 0);

// ---------- debt payoff ----------
const D = [{ name: "Card", balance: 1000, apr: 24, min: 30 }, { name: "Loan", balance: 500, apr: 6, min: 25 }];
const av = A.debtSim(D, 150, "avalanche"), sb = A.debtSim(D, 150, "snowball");
eq("avalanche pays the card first", av.done.Card < av.done.Loan, true);
eq("snowball pays the small loan first", sb.done.Loan < sb.done.Card, true);
eq("avalanche costs less interest", av.interest <= sb.interest, true);
eq("payments below interest never finish", A.debtSim([{ name: "X", balance: 10000, apr: 30, min: 10 }], 10, "avalanche").stuck, true);
// 0% loan: 1000 at 100/month = 10 months, no interest
const z = A.debtSim([{ name: "Z", balance: 1000, apr: 0, min: 100 }], 100, "avalanche");
eq("zero interest months", z.months, 10); eq("zero interest cost", z.interest, 0);

// ---------- what-if replays your paychecks ----------
reset("2026-11-08");
A.S.periods["2026-10-16"] = { date: "2026-10-16", amount: 1000, txns: [tx("2026-10-20", 400)] };
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-01", 400)] };
const wi = A.whatIf({ personalPct: 0.40, savingsPct: 0.50 }, 2);
eq("what-if leaves real settings alone", A.S.settings.personalPct, 0.44);
eq("what-if personal left on first", wi[0].b.personalLeft, 0);
eq("actual personal left on first", wi[0].a.personalLeft, 40);

// ---------- smart search ----------
let q = A.parseQuery("doordash over $25 since august");
eq("words", q.words, ["doordash"]);
eq("min", q.F.min, 25);
eq("since a month means the 1st of the latest August", q.F.from, "2026-08-01");
q = A.parseQuery("cat:dining <10 last month");
eq("category", q.F.cat, "dining"); eq("max", q.F.max, 10);
eq("last month range", [q.F.from, q.F.to], ["2026-10-01", "2026-10-31"]);
q = A.parseQuery("gas in september #trip amount:>=100");
eq("in a month", [q.F.from, q.F.to], ["2026-09-01", "2026-09-30"]);
eq("tag", q.F.tag, "trip"); eq("amount op", q.F.min, 100); eq("gas stays a word", q.words, ["gas"]);
q = A.parseQuery("since december");
eq("since a future month means last year", q.F.from, "2025-12-01");

// ---------- streaks and changes ----------
reset("2026-11-08");
A.S.periods["2026-10-16"] = { date: "2026-10-16", amount: 1000, txns: [tx("2026-10-17", 30, "personal", "Pizza Hut")] };
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-10-31", 80, "personal", "Pizza Hut"), tx("2026-11-05", 5)] };
eq("no-spend streak (Nov 6, 7, 8)", A.noSpendInfo().streak, 3);
const bc = A.biggestChange();
eq("biggest change vs same point last paycheck", [bc.k, bc.d], ["Dining", 50]);

// ---------- net worth ----------
reset("2026-11-08");
A.plan().assets = [{ id: "a", name: "Car", value: 8000, kind: "asset" }, { id: "b", name: "Mom loan", value: 500, kind: "owe" }];
A.plan().debts = [{ id: "d", name: "Card", balance: 1200, apr: 20, min: 40, inNW: true }, { id: "e", name: "Old", balance: 300, apr: 0, min: 0, inNW: false }];
A.plan().balances = { x: { name: "Checking", type: "depository", cur: 900 }, y: { name: "Amazon card", type: "credit", cur: 250 } };
eq("net worth", A.netWorth().total, 900 - 250 + 8000 - 500 - 1200);

// ---------- gas log ----------
reset("2026-11-08");
A.plan().gas = [{ id: "1", date: "2026-10-01", gallons: 10, total: 30, odo: 1000 }, { id: "2", date: "2026-10-10", gallons: 10, total: 32, odo: 1300 }, { id: "3", date: "2026-10-20", gallons: 8, total: 28, odo: 1540 }];
const gs = A.gasStats();
eq("miles per gallon", gs.mpg, 30);
near("price per gallon", gs.ppg, 90 / 28);
near("cost per mile", gs.cpm, 60 / 540, 0.0005);

// ---------- refunds and calendar file ----------
reset("2026-11-08");
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-04", -24.99, "personal", "AMAZON REFUND")] };
eq("refund shows up", !!A.watchArrived({ kind: "refund", amount: 24.99, made: "2026-11-01" }), true);
eq("refund before you added it doesn't count", !!A.watchArrived({ kind: "refund", amount: 24.99, made: "2026-11-06" }), false);
A.plan().bills = [{ id: "b", name: "Rent", amount: 900, freq: "monthly", due: "2026-12-01" }];
const ics = A.icsText();
eq("calendar has the bill", /SUMMARY:Rent \$900\.00/.test(ics) && /RRULE:FREQ=MONTHLY/.test(ics), true);
eq("calendar has paydays", /RRULE:FREQ=WEEKLY;INTERVAL=2/.test(ics), true);

// ---------- v43 ----------
reset("2026-11-08");
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-01", 10.25), tx("2026-11-02", 4.5)] };
eq("round-ups add up", A.roundUps("2026-10-30"), 1.25);
A.plan().opts = { roundups: true, roundupsFrom: "2026-10-30" };
c = A.calc("2026-10-30");
eq("round-ups leave Personal", c.personalLeft, A.r2(440 - 14.75 - 1.25));
eq("round-ups join savings", c.savings, A.r2(460 + 1.25));
A.plan().opts = {};
eq("round-ups off = no change", A.calc("2026-10-30").personalLeft, A.r2(440 - 14.75));

const st = A.parseStub("ACME Corp\nPay Date: 11/06/2026\nGross Pay 1,642.31 18,220.00\nFederal Income Tax 142.10\nSocial Security 101.82\nMedicare 23.81\nNY State Tax 61.20\n401(k) 82.12\nNet Pay 1,231.26");
eq("stub parse", [st.date, st.gross, st.net, st.fed, st.state, st.ss, st.med, st.ret], ["2026-11-06", 1642.31, 1231.26, 142.1, 61.2, 101.82, 23.81, 82.12]);

reset("2026-11-08");
A.S.periods["2026-10-16"] = { date: "2026-10-16", amount: 1000, txns: [Object.assign(tx("2026-10-20", 100), { src: "chase_amazon" }), Object.assign(tx("2026-11-02", 40), { src: "chase_amazon" })] };
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [Object.assign(tx("2026-11-05", 25), { src: "chase_amazon" }), Object.assign(tx("2026-11-05", 99), { src: "paypal" })] };
const cy = A.cardCycle({ src: "chase_amazon", closeDay: 3, dueDay: 28 });
eq("statement period", [cy.stmt.from, cy.stmt.to, cy.stmt.due], ["2026-10-04", "2026-11-03", "2026-11-28"]);
eq("statement amount (only that card, only that period)", cy.stmt.amt, 140);
eq("paid from the paycheck before the due date", cy.stmt.pay, "2026-11-27");
eq("current cycle so far", [cy.cur.amt, cy.cur.to, cy.cur.due], [25, "2026-12-03", "2026-12-28"]);
eq("month-end close day clamps", A.cardCycle({ src: "x", closeDay: 31, dueDay: 25 }, "2026-11-08").stmt.to, "2026-10-31");

reset("2026-11-08");
A.S.periods["2026-10-16"] = { date: "2026-10-16", amount: 1000, txns: [tx("2026-10-17", 6, "personal", "WAWA 123"), tx("2026-10-19", 7, "personal", "WAWA 77"), tx("2026-10-22", 5, "personal", "WAWA 9")] };
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-01", 12.99, "personal", "NETFLIX"), tx("2026-11-01", 12.99, "personal", "NETFLIX"), tx("2026-11-02", 30, "personal", "WAWA 5"), tx("2026-11-03", 180, "personal", "BEST BUY")] };
eq("charged twice found", A.dupGroups().length, 1);
A.plan().opts.dupOk = { [A.dupGroups()[0].k]: "2026-11-08" };
eq("dismissed duplicate stays quiet", A.dupGroups().length, 0);
eq("unusual: 5x usual + new big place", A.unusualCharges().map(x => x.desc).sort(), ["BEST BUY", "WAWA 5"]);
eq("rule reach counts matching charges", A.ruleReach(A.norm("WAWA 1")), 4);

reset("2026-11-08");
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-04", -30, "personal", "AMAZON REFUND"), tx("2026-11-05", 30, "income", "VENMO FROM MIKE")] };
eq("IOU ignores store refunds, takes Venmo", A.moneyInMatches(30, "2026-11-01", "Mike").map(x => x.desc), ["VENMO FROM MIKE"]);
eq("refund reminders take any money back", A.moneyInMatches(30, "2026-11-01").length, 2);
const tx2 = Object.assign(tx("2026-03-03", 50, "personal", "Pizza"), {}); A.S.periods["2026-03-01"] = { date: "2026-03-01", amount: 900, txns: [tx2, tx("2026-03-09", 20, "income", "Etsy"), Object.assign(tx("2026-03-10", 15, "personal", "Staples"), { tags: ["deductible"] })] };
const T = A.taxData("2026");
eq("tax: extra income + deductible", [T.extra, T.dedTotal, T.setAside], [50, 15, 12.5]);
eq("recap totals", A.recapData("2026").spent, 50 + 15 - 30);

// ---------- v44 ----------
reset("2026-11-03");
A.S.periods["2026-10-02"] = { date: "2026-10-02", amount: 1000, txns: [1, 2, 3, 4, 5].map(i => tx("2026-10-0" + (i + 2), 6 + i, "personal", "WAWA " + i)).concat([tx("2026-10-04", 80, "personal", "Pizza Hut"), tx("2026-10-05", 30, "personal", "Pizza Hut")]) };
A.S.periods["2026-10-16"] = { date: "2026-10-16", amount: 1000, txns: [tx("2026-10-20", 40, "gas", "SUNOCO"), tx("2026-10-21", 40, "personal", "SUNOCO"), ...[1, 2, 3].map(i => tx("2026-10-2" + i, 40, "gas", "SUNOCO"))] };
eq("sure: 5 Wawas, normal amount", A.sureFund({ flow: -9, desc: "WAWA 88" }), "personal");
eq("not sure: way bigger than usual", A.sureFund({ flow: -40, desc: "WAWA 88" }), null);
eq("not sure: mixed funds", A.sureFund({ flow: -40, desc: "SUNOCO" }), null);
eq("not sure: too few visits", A.sureFund({ flow: -20, desc: "Pizza Hut" }), null);
eq("not sure: money coming in", A.sureFund({ flow: 9, desc: "WAWA 88" }), null);
A.S.periods["2026-09-04"] = { date: "2026-09-04", amount: 1000, txns: [tx("2026-09-10", 50, "personal", "Pizza Hut")] };
const ci = A.checkinData("2026-10");
eq("check-in month total", ci.cur.total, A.r2(7+8+9+10+11+80+30+40));
eq("check-in vs usual", ci.avg, 50);
eq("check-in due early in the month", A.checkinDue(), true);
A.plan().opts.checkinSeen = "2026-10";
eq("check-in not due once seen", A.checkinDue(), false);

// ---------- v45 ----------
reset("2026-11-08");
A.S.periods["2026-10-30"] = { date: "2026-10-30", amount: 1000, txns: [tx("2026-11-01", 100), tx("2026-11-06", 100, "debt", "CHASE CARD PAYMENT")] };
let I5 = A.safeInfo(), F5 = A.forecastInfo(I5);
eq("forecast: 10/day so far, 4 more days", F5.end, A.r2(340 - 10 * 4));
eq("forecast: half of leftover to savings", F5.toSave, 150);
eq("week so far (Mon Nov 2 – Sun Nov 8)", A.weekSpent(), 0);
A.plan().bills = [{ id: "b", name: "Rent", amount: 300, freq: "monthly", due: "2026-11-20", fund: "personal" }];
const U5 = A.upcomingPaychecks(3);
eq("rent lands on the Nov 13 paycheck", [U5[1].start, U5[1].fromPersonal, U5[1].free], ["2026-11-13", 300, 140]);
eq("bank text", A.parseBankText("Chase: You made a $12.50 transaction with WAWA 8123 on Nov 7, 2026 at 3:02 PM"), { amount: 12.5, desc: "WAWA 8123", date: "2026-11-07" });
eq("bank text with slash date", A.parseBankText("PayPal: You sent $40.00 USD to John Smith. 11/05").desc, "John Smith");
eq("debt balance drops with payments after you set it", A.debtBal({ name: "Chase", balance: 1000, match: "chase card", asOf: "2026-11-01" }), 900);
eq("payments before then don't count", A.debtBal({ name: "Chase", balance: 1000, match: "chase card", asOf: "2026-11-07" }), 1000);
A.plan().challenge = { start: "2026-11-02", days: 7, cats: [] };
const CH = A.challengeInfo();
eq("challenge clean days", [CH.elapsed, CH.clean], [7, 7]);
A.S.periods["2026-10-30"].txns.push(tx("2026-11-04", 9));
eq("a slip breaks a day", A.challengeInfo().clean, 6);
A.S.periods["2026-10-30"].txns.push(Object.assign(tx("2026-11-04", 55), { tags: ["vacation"] }), Object.assign(tx("2026-11-04", -5), { tags: ["vacation"] }));
eq("tag spent (refunds count back)", A.tagSpent("vacation"), 50);

// LifeBud link
A.S.settings.goalMilestones = A.S.settings.goalMilestones || {};
A.plan().balances = { a1: { name: "Checking", mask: "1234", inst: "Chase", type: "depository", subtype: "checking", cur: 2500.5, avail: 2400, limit: null, at: "2026-11-09" }, a2: { name: "Gold", mask: "0001", inst: "Amex", type: "credit", subtype: "credit card", cur: 400.25, avail: null, limit: 5000, at: "2026-11-09" }, a3: { name: "NoBal", type: "depository" } };
A.plan().bills = [{ id: "b1", name: "Rent", amount: 1200, freq: "monthly", due: "2026-12-01" }];
const LBS = A.lbSummary();
eq("link: summary identifies itself", [LBS.v, LBS.app], [1, "payday"]);
eq("link: live balances included, accounts without a number skipped", LBS.accounts.map(a => [a.inst, a.name, a.type, a.current]), [["Chase", "Checking", "depository", 2500.5], ["Amex", "Gold", "credit", 400.25]]);
eq("link: paycheck numbers present", ["personal", "gas", "debt", "savings"].every(k => typeof LBS[k] === "object" && LBS[k]), true);
eq("link: bills carry a next date", LBS.bills.map(b => [b.name, b.amount, b.next >= A.todayIso()]), [["Rent", 1200, true]]);
eq("link: summary stays small and has no store names", JSON.stringify(LBS).length < 100000 && !/Pizza|VERIZON|Store/.test(JSON.stringify(LBS)), true);
(async () => { const r = await A.lbCode(); eq("link: no code when not signed in", r, { err: "Sign in with Google first." }); })();
eq("link: code no longer contains a refresh token", /refreshToken/.test(fs.readFileSync(path.join(__dirname, "..", "lblink.js"), "utf8").replace(/\/\/.*$/gm, "")), false);
// ---------- v50: server summary = page summary ----------
{
  const { buildSummary } = require(path.join(__dirname, "..", "server", "summary.js"));
  const pageCode = ["app.js", "lblink.js", "plan.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n;\n");
  const NOW = "2026-11-08T12:00:00";
  const docs = {
    settings: { personalPct: 0.44, savingsPct: 0.46, debtPct: 0.05, gasBudget: 60, extraSavingsPct: 0.5, extraGasPct: 0, leftoverFrom: "2026-10-16", leftoverSavePct: 0.5, selfName: "Me" },
    "p-2026-10-16": { kind: "period", date: "2026-10-16", amount: 1000, txns: [{ id: "a", date: "2026-10-20", amount: 30, fund: "personal", desc: "Pizza Hut" }] },
    "p-2026-10-30": { kind: "period", date: "2026-10-30", amount: 1000, txns: [{ id: "b", date: "2026-11-01", amount: 80, fund: "personal", desc: "Wegmans" }] },
    inbox: { items: [{ id: "i1", fp: "x1", src: "chase_bank", date: "2026-11-06", desc: "STARBUCKS", flow: -6.45, status: "pending", fund: "personal" }], seen: [] },
    plan: { bills: [{ id: "b1", name: "Phone", amount: 40, freq: "monthly", due: "2026-11-20", fund: "personal" }], limits: { Dining: 100 }, balances: { x: { name: "Checking", type: "depository", subtype: "checking", cur: 500, at: "2026-11-08" } } },
  };
  const srv = buildSummary(pageCode, docs, { url: "http://x/", now: NOW });
  reset("2026-11-08"); A.applyDocs(JSON.parse(JSON.stringify(docs))); A.S.ready = true;
  eq("server summary matches the page's, field for field", JSON.stringify(srv), JSON.stringify(A.lbSummary()));
  eq("server summary has the Review count", srv.review.pending, 1);
  const withNew = JSON.parse(JSON.stringify(docs));
  withNew.autopull = { items: [
    { id: "t1", accountId: "acc1", type: "depository", subtype: "checking", inst: "Chase", date: "2026-11-07", desc: "SHELL OIL", flow: -41.2 },
    { id: "t2", accountId: "acc1", type: "depository", subtype: "checking", inst: "Chase", date: "2026-11-01", desc: "Wegmans", flow: -80 },
  ] };
  const s2 = buildSummary(pageCode, withNew, { url: "http://x/", now: NOW });
  eq("new bank charge counts, one Payday already has doesn't", s2.review.pending, 2);
  const s3 = buildSummary(pageCode, docs, { url: "http://x/", now: NOW, items: [{ itemId: "i", institution: "Chase", accounts: [{ id: "x", name: "Checking", mask: "1234", type: "depository", subtype: "checking", current: 812.5, available: 800, limit: null }], error: null }] });
  eq("fresh bank balance used", s3.accounts.map(a => a.current), [812.5]);
}


// ---------- pasted activity pages ----------
{
  reset("2026-11-13"); A.S.settings.selfName = "Yianni Pantaratos";
  const P = (text, card) => A.parseActivityText(text, {card});
  const flat = r => r.items.map(i => `${i.date} ${i.desc} ${i.flow}`);

  // Layout A: grouped under date headings, name / type / amount
  let r = P(`Activity
All transactions
Filter   Download
Nov 12, 2026
Temu
Payment sent
-$24.99
Nov 10, 2026
Dave Smith
Payment received
+$40.00
Nov 9, 2026
Payment to Yianni Pantaratos
Payment sent
-$500.00 USD`, false);
  eq("layout A: date headings, names, signs", flat(r), ["2026-11-12 Temu -24.99", "2026-11-10 Dave Smith 40", "2026-11-09 Payment to Yianni Pantaratos -500"]);

  // Layout B: date inside the subtitle line
  r = P(`Temu
Nov 12, 2026 • Payment sent
-$24.99 USD
CityMD
Nov 9 • Payment sent
-$75.00 USD`, false);
  eq("layout B: date in the subtitle", flat(r), ["2026-11-12 Temu -24.99", "2026-11-09 CityMD -75"]);

  // Layout C: copied table, tab separated, Gross / Fee / Net columns
  r = P("Date\tName\tType\tStatus\tGross\tFee\tNet\nNov 12, 2026\tTemu\tPayment\tCompleted\t-$24.99\t$0.00\t-$24.99\nNov 11, 2026\tNicokick\tPayment\tCompleted\t-$374.91\t$0.00\t-$374.91", false);
  eq("layout C: table, fee and net columns not double counted", flat(r), ["2026-11-12 Temu -24.99", "2026-11-11 Nicokick -374.91"]);

  // Layout D: a card's own page, charges shown as positive numbers, a payment shown negative, one pending
  r = P(`PayPal Cashback Mastercard
Available credit $2,340.00
Recent activity
Nov 12
TEMU.COM
$89.27
Nov 11
NICOKICK
$374.91
Nov 10
Payment Thank You
-$300.00
Nov 13
SHEETZ
Pending
$40.12`, true);
  eq("layout D: positive charges flipped to money out", flat(r), ["2026-11-12 TEMU.COM -89.27", "2026-11-11 NICOKICK -374.91", "2026-11-10 Payment Thank You 300"]);
  eq("layout D: pending row left out and counted", r.skip.pending, 1);
  eq("layout D: header balance is not a charge", r.items.some(i => /available/i.test(i.desc)), false);

  // No minus signs anywhere: guess direction from the words
  r = P(`Nov 12, 2026
Temu
Payment sent
$24.99
Nov 11, 2026
Amazon
Refund
$12.00`, false);
  eq("no signs: words decide direction", flat(r), ["2026-11-12 Temu -24.99", "2026-11-11 Amazon 12"]);

  // Funding rows, cancelled rows and other currencies are left out
  r = P(`Nov 12, 2026
Bank deposit
Completed
$50.00
Nov 11, 2026
Temu
Canceled
-$9.99
Nov 10, 2026
Shop UK
-$12.00 GBP
Nov 9, 2026
CVS
Completed
-$8.00`, false);
  eq("funding, canceled and foreign-currency rows dropped", flat(r), ["2026-11-09 CVS -8"]);

  // Dates: no year (this year, or last year if that would be in the future), month/day/year, "Yesterday"
  r = P(`Dec 28
Old thing
-$5.00
11/05/2026
Slash date
-$6.00
Yesterday
Y-day
-$7.00`, false);
  eq("date forms", r.items.map(i => i.date), ["2025-12-28", "2026-11-05", "2026-11-12"]);

  // Nothing readable: no items, but we still get a peek for diagnosing
  r = P("Welcome back!\nYour summary\nNo transactions yet", false);
  eq("nothing found gives no items and a peek", [r.items.length, r.peek.length > 0], [0, true]);

  eq("source guess: card page", A.guessPasteSrc("PayPal Cashback Mastercard\nAvailable credit $5"), "paypal_mc");
  eq("source guess: activity page mentioning the card stays PayPal activity", A.guessPasteSrc("Activity\nPayment to PayPal Cashback Mastercard\n-$100.00"), "paypal");

  // Pasted rows go through the normal import: older dates are kept (own range), duplicates and card payments handled
  reset("2026-11-13");
  A.S.settings.selfName = "Yianni Pantaratos";
  A.S.periods["2026-10-30"] = {kind: "period", date: "2026-10-30", amount: 1700, txns: []};
  A.S.periods["2026-10-16"] = {kind: "period", date: "2026-10-16", amount: 1700, txns: [{id: "x1", date: "2026-10-20", desc: "Temu", fund: "personal", amount: 24.99, src: "chase_amazon"}]};
  const rr = {id: "r1", src: "paypal_mc", flip: false, range: ["2026-10-18", "2026-11-12"], items: [
    {date: "2026-10-20", desc: "TEMU.COM", flow: -24.99},
    {date: "2026-10-22", desc: "NICOKICK", flow: -374.91},
    {date: "2026-11-05", desc: "Payment Thank You", flow: 300}]};
  A.addImport(rr);
  const left = A.S.inbox.items.filter(i => i.status === "pending").map(i => i.desc);
  eq("paste import: older charge kept, duplicate of a confirmed charge and the card payment not sent to Review", left, ["NICOKICK"]);
}


// ---------- pending charges: send early, recognize the posted copy, warn at close-out ----------
{
  reset("2026-11-26");
  A.S.recon = {matches: []}; A.S.amazon = {ships: []};
  A.S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1700, txns: []};
  const rows = () => ([
    {date: "2026-11-25", desc: "PAYMENT TO CHASE CARD ENDING IN 7440 11/25", flow: -68.81, src: "chase_bank", outcome: "pending"},
    {date: "2026-11-25", desc: "PAYMENT-THANK YOU", flow: 68.81, src: "chase_amazon", outcome: "pending"},
    {date: "2026-11-24", desc: "Amazon", flow: -12.56, src: "chase_amazon", outcome: "pending"}]);
  A.PL.last = {start: "2026-11-13", end: "2026-11-26", at: ctx.Date.now(), notes: [], rows: rows()};
  eq("pending: only the real charge counts, not the card payment's two sides", A.pendingForPaycheck("2026-11-13").map(r => r.desc), ["Amazon"]);
  eq("pending: close-out checklist sees it", A.closeoutInfo("2026-11-13").pend.length, 1);
  eq("pending: card payment rows are recognized as nothing-to-do", [A.pendingAuto(rows()[0]), A.pendingAuto(rows()[1]), A.pendingAuto(rows()[2])], [true, true, false]);

  // old pulls are ignored
  A.PL.last.at = ctx.Date.now() - 6 * 864e5;
  eq("pending: a pull from 6 days ago isn't used", A.pendingForPaycheck("2026-11-13").length, 0);
  A.PL.last.at = ctx.Date.now();

  // send it to Review early
  A.pullForce(2);
  const early = A.S.inbox.items.filter(i => i.status === "pending");
  eq("early: lands in Review, marked early", [early.length, early[0].desc, early[0].flow, early[0].early === true], [1, "Amazon", -12.56, true]);
  eq("early: no longer listed as pending at close-out", A.closeoutInfo("2026-11-13").pend.length, 0);

  // the posted copy arrives while the early one is still waiting in Review: hidden as a duplicate
  A.addImport({id: "p1", src: "chase_amazon", flip: false, range: ["2026-11-13", "2026-11-26"], items: [{date: "2026-11-26", desc: "AMAZON MKTPL*AB12", flow: -12.56}]});
  eq("early: posted copy hidden as a duplicate, early one stays", [A.S.inbox.items.filter(i => i.status === "pending").length, A.S.inbox.items.filter(i => i.status === "dup").length], [1, 1]);

  // confirmed early (or added by hand with +): the posted copy is also hidden
  reset("2026-11-26");
  A.S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1700, txns: [{id: "m1", date: "2026-11-24", desc: "Amazon", fund: "personal", amount: 12.56, src: "manual"}]};
  A.addImport({id: "p2", src: "chase_amazon", flip: false, range: ["2026-11-13", "2026-11-26"], items: [{date: "2026-11-25", desc: "AMAZON MKTPL*AB12", flow: -12.56}]});
  eq("added by hand: posted copy hidden, nothing double counted", [A.S.inbox.items.filter(i => i.status === "pending").length, A.S.inbox.items.filter(i => i.status === "dup").length], [0, 1]);

  // but a different amount is NOT hidden (a gas hold that posts for more)
  A.addImport({id: "p3", src: "chase_amazon", flip: false, range: ["2026-11-13", "2026-11-26"], items: [{date: "2026-11-25", desc: "SHEETZ", flow: -40.12}]});
  eq("a different amount still shows up in Review", A.S.inbox.items.filter(i => i.status === "pending").map(i => i.desc), ["SHEETZ"]);
}


// ---------- live balances, and LifeBud's summary rewritten on every refresh ----------
const liveTest = (async () => {
  try{
    reset("2026-11-28");
    const S = A.S; S.ready = true; S.view = "settings"; S.settings.plaidUrl = "https://x.run.app";
    S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1700, txns: []};
    const writes = [], calls = []; let mode = "live";
    A.store.cloud = {uid: "u1", ref: {doc: () => ({set: async () => {}, delete: async () => {}})}};
    A.FB.db = {collection: () => ({doc: () => ({collection: () => ({doc: () => ({set: async v => { writes.push(v); }})})})})};
    A.FB.user = {getIdToken: async () => "t"};
    const acct = (cur, av) => ({id: "a1", name: "Checking", mask: "1", type: "depository", subtype: "checking", current: cur, available: av});
    ctx.plaidCall = async action => { calls.push(action);
      if (action === "balances"){ if (mode === "old") throw new Error("Unknown request."); return {items: [{itemId: "i1", institution: "Chase", live: true, accounts: [acct(1200.5, 1100.25)]}]}; }
      return {items: [{itemId: "i1", institution: "Chase", accounts: [mode === "same" ? acct(1200.5, 1100.25) : acct(900, 900)]}]}; };

    await A.plaidLoad(true);
    const b1 = A.plan().balances.a1;
    eq("live refresh: asks the server for live balances", calls, ["balances"]);
    eq("live refresh: stores the live numbers, marked live, with a time", [b1.cur, b1.avail, b1.live, typeof b1.ts], [1200.5, 1100.25, true, "number"]);
    const s1 = JSON.parse(writes[0].json);
    eq("live refresh: LifeBud summary written once, with the live balance and the same shape", [writes.length, s1.accounts[0].current, s1.v, !!s1.period.nextPayday, typeof writes[0].at], [1, 1200.5, 1, true, "number"]);
    eq("live refresh: summary says the balances are live and when", [s1.balances.live, typeof s1.balances.at], [true, "number"]);

    await A.plaidLoad(true);
    eq("same numbers again: LifeBud summary is still rewritten with a new time", writes.length, 2);

    mode = "same"; await A.plaidLoad();
    eq("a stored-balance load with the same numbers keeps the live stamp", [A.plan().balances.a1.live, calls[calls.length - 1]], [true, "items"]);
    eq("a stored-balance load also rewrites the summary", writes.length, 3);

    mode = "stale"; await A.plaidLoad();
    eq("a stored-balance load with different numbers replaces them and is not marked live", [A.plan().balances.a1.cur, A.plan().balances.a1.live], [900, false]);

    mode = "old"; await A.plaidLoad(true);
    eq("older server: falls back to the stored balance", [calls[calls.length - 2], calls[calls.length - 1]], ["balances", "items"]);
    eq("older server: says the server needs the update", /older version/.test(A.PL.balNote), true);
    eq("older server: summary still rewritten", writes.length, 5);
  }catch(e){ fail++; console.log("✗ live balances test crashed: " + (e && e.stack || e)); }
})();


// ---------- Available vs Current: bank accounts count what you actually have ----------
// (runs after the async live-balance test above, because both use the shared test state)
liveTest.then(() => {
  reset("2026-11-28");
  const P = A.plan();
  P.balances = {
    c1: {name: "CHASE COLLEGE", mask: "1582", inst: "Chase", type: "depository", subtype: "checking", cur: 192.47, avail: 1436.47, limit: null, at: "2026-11-28", ts: 1, live: true},
    k1: {name: "CREDIT CARD", mask: "7440", inst: "Chase", type: "credit", subtype: "credit card", cur: 12.56, avail: null, limit: 4000, at: "2026-11-28", ts: 1, live: false},
    s1: {name: "NO AVAILABLE", mask: "9", inst: "X", type: "depository", subtype: "savings", cur: 300, avail: null, limit: null, at: "2026-11-28"}};
  const bank = () => A.netWorth().rows.filter(r => r.from === "bank").map(r => r.v);
  eq("net worth: a checking account counts Available (the pending deposit is included), a card counts what's owed", bank(), [1436.47, -12.56, 300]);
  P.opts.nwPosted = true;
  eq("net worth: the switch counts the posted (Current) balance instead", bank(), [192.47, -12.56, 300]);
  P.opts.nwPosted = false;
  eq("which balance is counted, by account kind", [A.acctBasis(P.balances.c1), A.acctBasis(P.balances.k1), A.acctBasis(P.balances.s1)], ["available", "owed", "current"]);
  const acc = A.lbAccounts();
  eq("LifeBud summary: says which balance Payday counts", acc.map(x => [x.balance, x.basis]), [[1436.47, "available"], [12.56, "owed"], [300, "current"]]);
  eq("LifeBud summary: still carries both current and available", [acc[0].current, acc[0].available], [192.47, 1436.47]);
  // the label comes from what was last checked, not from whichever list loaded last
  const line = A.balLine({id: "c1", name: "CHASE COLLEGE", type: "depository", current: 192.47, available: 1436.47}, {});
  eq("accounts line: shows both numbers and still says checked live after a later stored load", [/Current \$192\.47/.test(line), /Available \$1,436\.47/.test(line), /checked live/.test(line)], [true, true, true]);
  const line2 = A.balLine({id: "s1", name: "NO AVAILABLE", type: "depository", current: 300, available: null}, {});
  eq("accounts line: an account never checked live says it's stored", /stored by Plaid/.test(line2), true);
});


// ---------- v55: a paycheck that lands early or late ----------
const v55Test = liveTest.then(async () => {
  const dep = (date, flow) => ({id: Math.random().toString(36).slice(2), date, desc: "ACME PAYROLL", flow, fund: "paycheck", status: "pending"});
  // early deposit: starts the day money arrives, schedule stays on the usual Friday
  reset("2026-11-30");
  A.S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1500, txns: []};
  await A.confirmItemsRun([dep("2026-11-26", 1500)], null);
  eq("early deposit starts a paycheck on the day it arrived", A.periodList(), ["2026-11-13", "2026-11-26"]);
  eq("early paycheck remembers the usual Friday", A.S.periods["2026-11-26"].usual, "2026-11-27");
  eq("the next payday carries on from the usual Friday", A.nextPayday(), "2026-12-11");
  eq("the early paycheck ends the day before the next usual payday", A.periodEnd("2026-11-26"), "2026-12-10");
  eq("the earlier paycheck ends the day before the early one", A.periodEnd("2026-11-13"), "2026-11-25");
  // on-time deposit: no usual date needed
  reset("2026-11-30");
  A.S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1500, txns: []};
  await A.confirmItemsRun([dep("2026-11-27", 1500)], null);
  eq("on-time deposit has no usual date", [A.periodList(), A.S.periods["2026-11-27"].usual], [["2026-11-13", "2026-11-27"], undefined]);
  eq("next payday after an on-time one", A.nextPayday(), "2026-12-11");
  // a deposit next to a paycheck you already have is the SAME paycheck
  reset("2026-11-30");
  A.S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1500, txns: []};
  A.S.periods["2026-11-27"] = {kind: "period", date: "2026-11-27", amount: 1400, txns: []};
  await A.confirmItemsRun([dep("2026-11-26", 1573.63)], null);
  eq("deposit a day off an existing paycheck does not start a second one", A.periodList(), ["2026-11-13", "2026-11-27"]);
  eq("and updates that paycheck's amount", A.S.periods["2026-11-27"].amount, 1573.63);
  // a deposit 14 days later is a normal new paycheck
  await A.confirmItemsRun([dep("2026-12-11", 1500)], null);
  eq("a deposit 14 days on is a new paycheck", A.periodList(), ["2026-11-13", "2026-11-27", "2026-12-11"]);
  // helpers
  eq("nearPaycheck sees 6 days but not 7", [A.nearPaycheck("2026-12-03"), A.nearPaycheck("2026-12-04")], ["2026-11-27", null]);
  // the mess from before: Nov 13, Nov 26 (deposit) and Nov 27 (started by hand) are all counted
  reset("2026-11-30");
  A.S.periods["2026-11-13"] = {kind: "period", date: "2026-11-13", amount: 1573.63, txns: [tx("2026-11-20", 200)], closed: {at: 1}};
  A.S.periods["2026-11-26"] = {kind: "period", date: "2026-11-26", amount: 1573.63, txns: [tx("2026-11-26", 40)]};
  A.S.periods["2026-11-27"] = {kind: "period", date: "2026-11-27", amount: 1573.63, txns: [tx("2026-11-29", 188.05)]};
  eq("two paychecks a day apart are flagged", A.dupPaychecks(), ["2026-11-26", "2026-11-27"]);
  const owedBefore = A.calc("2026-11-26").savings + A.calc("2026-11-27").savings;
  A.combinePaychecks("2026-11-26", "2026-11-27", "early");
  eq("combining leaves one paycheck from the day the money arrived", A.periodList(), ["2026-11-13", "2026-11-26"]);
  eq("it keeps the usual Friday", A.S.periods["2026-11-26"].usual, "2026-11-27");
  eq("all the charges moved into it", A.S.periods["2026-11-26"].txns.map(t => t.amount).sort((a, b) => a - b), [40, 188.05]);
  eq("only one paycheck is counted now", A.S.periods["2026-11-26"].amount, 1573.63);
  near("savings owed is for one paycheck (46% of pay + half of last paycheck's leftover), not two", A.calc("2026-11-26").savings, 970.07);
  eq("and far less than when both were counted", A.calc("2026-11-26").savings < owedBefore - 700, true);
  eq("no more duplicate warning", A.dupPaychecks(), null);
  eq("the next payday is the Friday after", A.nextPayday(), "2026-12-11");
  // picking the later amount instead
  reset("2026-11-30");
  A.S.periods["2026-11-26"] = {kind: "period", date: "2026-11-26", amount: 1000, txns: []};
  A.S.periods["2026-11-27"] = {kind: "period", date: "2026-11-27", amount: 1573.63, txns: []};
  A.combinePaychecks("2026-11-26", "2026-11-27", "late");
  eq("combine can keep the other amount", [A.periodList(), A.S.periods["2026-11-26"].amount], [["2026-11-26"], 1573.63]);
});


// ---------- v56: savingsMoves in the LifeBud summary ----------
v55Test.then(() => {
  reset("2026-12-04");
  A.S.ready = true;
  A.S.periods["2026-11-26"] = {kind: "period", date: "2026-11-26", amount: 1500, txns: [tx("2026-11-27", 50, "savings", "Moved to savings")]};
  const old = A.S.periods["2026-11-26"].txns[0];   // confirmed before the feature: never listed
  eq("savingsMoves starts empty (older moves are not listed)", A.lbSummary().savingsMoves, []);
  const m1 = tx("2026-12-03", 300, "savings", "Moved to savings"), m2 = tx("2026-12-04", 125.5, "savings", "Moved to savings");
  A.S.periods["2026-11-26"].txns.push(m1); A.logSavingsMove(m1);
  A.S.periods["2026-11-26"].txns.push(m2); A.logSavingsMove(m2);
  let L = A.lbSummary().savingsMoves;
  eq("lists the confirmed moves, newest last", L.map(x => [x.id, x.amount]), [[m1.id, 300], [m2.id, 125.5]]);
  eq("each entry has just id, amount, at (epoch ms)", L.map(x => Object.keys(x).join(",") + ":" + (typeof x.at)), ["id,amount,at:number", "id,amount,at:number"]);
  eq("no undone key unless undone", L.some(x => "undone" in x), false);
  const keys = Object.keys(A.lbSummary());
  eq("the rest of the summary is still there", ["v", "app", "version", "url", "period", "personal", "gas", "debt", "savings", "review", "goals", "milestones", "subs", "budgets", "bills", "topCats", "daily", "dailyFrom", "accounts", "balances"].every(k => keys.includes(k)), true);
  // undo: delete the charge
  A.S.periods["2026-11-26"].txns = A.S.periods["2026-11-26"].txns.filter(x => x.id !== m1.id);
  L = A.lbSummary().savingsMoves;
  eq("an undone move stays listed, marked undone, id and amount unchanged", L.map(x => [x.id, x.amount, x.undone === true]), [[m1.id, 300, true], [m2.id, 125.5, false]]);
  eq("the undone mark is remembered in settings so it is saved", A.S.settings.savingsMoves.map(x => !!x.undone), [true, false]);
  A.S.periods["2026-11-26"].txns.push(m1);
  eq("it can't flip back once undone", A.lbSummary().savingsMoves[0].undone, true);
  // a charge changed away from savings counts as undone too
  m2.fund = "personal";
  eq("moving the charge out of savings marks it undone", A.lbSummary().savingsMoves[1].undone, true);
  // only the last 50, ids never reused
  reset("2026-12-04"); A.S.ready = true;
  A.S.periods["2026-11-26"] = {kind: "period", date: "2026-11-26", amount: 1500, txns: []};
  const ids = [];
  for (let k = 0; k < 55; k++){ const m = tx("2026-12-04", k + 1, "savings"); A.S.periods["2026-11-26"].txns.push(m); A.logSavingsMove(m); ids.push(m.id); }
  L = A.lbSummary().savingsMoves;
  eq("keeps the last 50, newest last", [L.length, L[0].amount, L[49].amount], [50, 6, 55]);
  eq("ids are all different", new Set(ids).size, 55);
  // the server's summary carries it too (it builds from the same saved settings and charges)
  const { buildSummary } = require(path.join(__dirname, "..", "server", "summary.js"));
  const pageCode = ["app.js", "lblink.js", "plan.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n;\n");
  const docs = { settings: { personalPct: 0.44, savingsPct: 0.46, debtPct: 0.05, gasBudget: 60, extraSavingsPct: 0.5, extraGasPct: 0, leftoverFrom: "2026-10-16", leftoverSavePct: 0.5, selfName: "Me",
      savingsMoves: [{ id: "k1", amount: 200, at: 111 }, { id: "k2", amount: 75, at: 222 }] },
    "p-2026-11-26": { kind: "period", date: "2026-11-26", amount: 1500, txns: [{ id: "k1", date: "2026-12-01", amount: 200, fund: "savings", desc: "Moved to savings" }] }, inbox: { items: [], seen: [] }, plan: {} };
  const sv = buildSummary(pageCode, docs, { url: "http://x/", now: "2026-12-04T12:00:00" });
  eq("server summary: lists moves and marks the one whose charge is gone as undone", sv.savingsMoves, [{ id: "k1", amount: 200, at: 111 }, { id: "k2", amount: 75, at: 222, undone: true }]);
});

setTimeout(() => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }, 400);
