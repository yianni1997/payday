PAYDAY - SETUP GUIDE
====================

LIVE BANK PULLS: see SETUP-PLAID.txt (Accounts tab).
v42/v43 NOTE: for bank balances, automatic pulls and phone alerts, update your server once (see "PART D" in SETUP-PLAID.txt).
The tests folder is optional: on a computer with Node,
run  node tests/run-tests.js  to check the money math.


UPDATING YOUR SITE FROM INSIDE THE APP (after the one-time setup in Settings > Update the app)
1. Settings > Update the app > Choose update zip, and pick Payday-app.zip.
2. Review the list of changed files, tap Publish.
3. Wait about 2 minutes, then tap Refresh app.


UPDATING YOUR GITHUB SITE BY HAND (the old way)
1. Unzip Payday-app.zip on your computer.
2. In your GitHub repo: Add file > Upload files. Drag in EVERY file from the zip
   (the old ones get replaced; three firebase-*.js files are new). Commit changes.
3. Wait about 2 minutes, then close and reopen Payday twice.


TURNING ON SYNC + GOOGLE DRIVE BACKUPS  (one time, about 15 minutes, easiest on a computer)
Everything below is free and lives in YOUR Google account. Nothing here is connected to Claude.

1. CREATE THE PROJECT
   Go to console.firebase.google.com and sign in with your Google account.
   Create a project, name it "Payday". Turn OFF Google Analytics. Create.

2. TURN ON GOOGLE SIGN-IN
   Left menu: Build > Authentication > Get started.
   Sign-in method tab > Google > Enable. Pick your email as support email. Save.

3. ALLOW YOUR SITE
   Still in Authentication: Settings tab > Authorized domains > Add domain:
       yianni1997.github.io

4. CREATE THE DATABASE
   Left menu: Build > Firestore Database > Create database.
   Pick a location near you. Choose "Start in production mode". Create.
   Then open the Rules tab, delete everything there, paste this, and Publish:

rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    // LifeBud's read-only sign-in can read the summary and nothing else (version 49).
    match /users/{uid}/summary/lifebud {
      allow read: if request.auth != null && request.auth.token.lb == uid;
    }
  }
}

   (These rules mean only you, signed in with your Google account, can read or change your data.)

5. GET THE SETUP CODE
   Click the gear next to "Project Overview" > Project settings.
   Scroll to "Your apps" > click the web icon </>. Nickname: Payday. Register app.
   Copy the whole block that starts with  const firebaseConfig = {  and ends with  };
   (Skip "Firebase Hosting".)

6. TURN ON GOOGLE DRIVE ACCESS
   Go to console.cloud.google.com/apis/library/drive.googleapis.com
   At the top, make sure your Payday project is selected. Click Enable.

7. CONNECT PAYDAY (on your computer)
   Open your Payday site > Settings > "Sync and Google Drive backup".
   Paste the block from step 5 > Save setup > Sign in with Google.
   Allow it to see the Drive files it creates.

8. CONNECT YOUR PHONE
   On the computer: Settings > "Copy link for another device". Email or text that link to yourself.
   On the phone, open the link in Chrome (or open it, then reopen Payday from your home screen).
   Settings > Sign in with Google (same account).
   Whatever is on each device gets combined. Nothing is lost.


HOW BACKUPS WORK ONCE IT'S ON
- Your data lives in your Firebase project, so clearing your phone or browser doesn't delete it.
- Once a day, a dated copy goes in a "Payday backups" folder in your Google Drive (last 60 days kept).
  It runs the first time you tap anything in the app that day. Google may flash up for a second.
- Once a day a copy is also kept in Firebase (last 30 days). Settings > "Show daily backups"
  lets you go back if you delete something by mistake.


IF SOMETHING GOES WRONG
- "Add yianni1997.github.io to Authorized domains": redo step 3.
- "Turn on the Google Drive API": redo step 6 with the Payday project selected.
- Google says "Access blocked" or "app not verified": in console.cloud.google.com go to
  APIs & Services > OAuth consent screen. If it's in Testing, add your Gmail under Test users
  (or click Publish app).
- Sign-in window doesn't appear: allow pop-ups for your Payday site in the browser.


LIFEBUD LINK (version 46)
Settings > Sync > LifeBud: Copy LifeBud code (paste it in LifeBud > Settings > Payday) and Update summary now. Payday saves a numbers-only summary, plus your live account balances, in your Firebase. LifeBud's Net worth card uses those balances. This update adds a new file, lblink.js, so use the same update steps as always (it is in the zip).

Version 47: Update summary now (Settings > Sync > LifeBud) now shows what was sent, or why account balances were left out.

PASTE FROM PAYPAL (version 51)
Import tab > "Paste text instead", or Match a statement > "Or paste the page text".
Open a PayPal page (your Activity page, or your card's own activity or statement page), select everything
(Ctrl+A, or long-press > Select all on a phone), copy, and paste. Payday finds the charges and sends them
through the usual steps: duplicates caught, card payments and reloads left out, nothing counts until you confirm
it in Review. Pending rows are skipped until they post. No server update is needed for this version.
Note: PayPal's general Activity page only lists card purchases that went through PayPal. Purchases where you
tapped or typed the card directly are on the card's own page or statement.

PENDING CHARGES (version 52)
In "What the pull found", a pending charge now has "Send to Review now". Use it when you're sure of the amount,
for example before closing out a paycheck. When the posted copy arrives later, Payday hides it as a duplicate of
the one you sent (same amount, within 4 days). Card payments and reloads show "nothing to do", because Payday leaves
them out anyway. The close-out checklist now lists charges still pending from your last pull.
Charges you add by hand with + are also recognized when the posted copy arrives. No server update is needed.

LIVE BALANCES (version 53)
Accounts tab > "Refresh list" now asks each bank for a live balance (Plaid /accounts/balance/get). Before, it only
re-read the balance Plaid had stored, which can be hours old. Each account shows Current and Available and says whether
it was "checked live" or "stored by Plaid". Net worth shows the same, with an "Update from your banks now" link.
Every balance refresh also rewrites the LifeBud summary (users/<you>/summary/lifebud) with a new "at" time, even if no
number changed. The summary keeps its shape (v: 1, period.nextPayday, ...) and gains one field: balances {at, live}.

TO TURN IT ON you must update your server, because live balances are a new server action:
  1. Google Cloud > Cloud Run functions > payday-server > Edit source.
  2. Replace index.js with server/index.js from this zip. (package.json and summary.js are unchanged.)
  3. Deploy and wait for the green check. No new variables are needed.
Until you do, "Refresh list" still works but says your server is an older version and shows the stored balances.
OPTIONAL: add the variable LIVE_BALANCES=1 to the function so the scheduled run (Part D) also asks your banks for live
balances every few hours, so LifeBud stays accurate while Payday is closed. Leave it off to contact your banks only
when you press Refresh list or "Update summary now".
COST: Plaid's Trial plan includes the Balance product, and calls on your existing connections aren't capped, so this
costs nothing on the Trial plan. If you ever upgrade to a paid Plaid plan, each live check becomes a billable request.
CHECK IT WORKED: (1) note a balance in Payday, press Refresh list; the account should say "checked live" with a time.
(2) In LifeBud tap "Read Payday now"; it should say it updated, with an "as of" time a moment ago.
Some banks can't give a live balance; those fall back to the stored one and the Accounts tab says so.
Tests: node tests/run-tests.js (app) and node tests/run-server-tests.js (server, with a fake Plaid).

AVAILABLE VS CURRENT (version 54)
Banks report two balances. CURRENT is only what has posted. AVAILABLE also counts pending deposits (like a paycheck that
hasn't posted yet) and pending charges, which is what you actually have right now. Payday now counts Available for bank
accounts in Net worth (cards and loans still count what you owe). Net worth has a switch to count the posted (Current)
balance instead. The Accounts tab shows both numbers for every account and says "checked live <time>" based on the last
check, even if the list is reloaded afterwards (for example after a pull).
LifeBud summary: each account in summary.accounts keeps current and available, and now also has balance (the number Payday
counts) and basis ("available", "current", or "owed" for cards and loans). LifeBud can use balance and basis directly.
No server update is needed for this version (the server is the same as v53).
