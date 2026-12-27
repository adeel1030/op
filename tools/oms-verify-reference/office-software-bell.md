# Change for OMS: a small bell for the office software (Office Pro)

This is an addition to `office-software-prompt.md` (billPull), `office-software-stock-journal.md` (workPull) and
`office-software-mirror.md` (officeMirror). **Nothing in those changes.** `bill.js`, `work.js`, `mirror.js`, the staff app and
the order website stay as they are.

## Why (from the owner, M A Products INDIA)
Today Office Pro asks OMS every few minutes "anything new?". The owner wants Office Pro to know **as soon as** something is
waiting, and to stop asking when nothing changed (fewer Firestore reads).

A PC in the office can not be called from outside. So OMS rings a small bell in the **Realtime Database**, and Office Pro keeps
one connection open to it and listens. When it rings, Office Pro calls `billPull` / `workPull` / `officeMirror` like before.

**The bell holds only three times. Never a party, order number, item, amount, GSTIN or phone.**
```
bell/{bellId} = { orders: <ms>, work: <ms>, copy: <ms> }
```

## Files given with this note
| File | Goes to |
|---|---|
| `bell.js` | `D:\OMS\OMS User Files\oms-verify\functions\bell.js` |
| `database.rules.json` | `D:\OMS\OMS User Files\oms-verify\database.rules.json` |

`bell.js` was written against the OMS repo copy of 25/12/2026 (`tools/oms-verify-reference/bill.js`, `work.js`, `mirror.js`) and tested
with a pretend database: 23 checks passed. **It has not run on real Firebase yet.** Please check it against the live files first.

## What to do

### 1. The owner creates the Realtime Database (once, by hand)
Firebase console → project `oms-m-a-products-india` → **Realtime Database** → **Create database** → location **Singapore
(asia-southeast1)** → **locked mode** → Enable. Copy the address shown there.

### 2. Check in `bell.js`
- `DB_URL` = that address (no `/` at the end).
- `core.COL.server`, `core.safeEq`, `core.sha256`, `core.overLimit` are used the same way as in `bill.js`.
- `orders` rings when `billWant` becomes true, or when `billSent.rev` / `billSent.at` changes while it is still true.
- `activityLog` rings when `tallyWant` becomes true, or when `tallySent.rev` / `op` / `at` changes while it is still true.
- `mirrorLog` rings on each new log line.
- `ack`, `billed`, `booked`, `undone` and `note` must **not** ring (they do not: `billWant` / `tallyWant` are not true then).

### 3. `functions/index.js`
```js
const bell = require('./bell')(db, core);
exports.officeBell = bell.officeBell;
exports.bellOrders = bell.bellOrders;
exports.bellWork = bell.bellWork;
exports.bellCopy = bell.bellCopy;
```
The three triggers must be in the same region as the Firestore database (asia-south2), like `mirrorOrders`.

### 4. `firebase.json`
Add next to `"firestore"`: `"database": { "rules": "database.rules.json" }`

Rules: everything is closed. Only `bell/{id}` with a 64-letter id can be read, and only by someone who knows the id. Nobody can
write from outside or list the ids. Only the server functions write.

### 5. `BELL-DEPLOY.bat` (like `WORK-DEPLOY.bat`)
Back up the old files to `_purani-files` first, then deploy only these:
```
firebase deploy --only functions:verify:officeBell,functions:verify:bellOrders,functions:verify:bellWork,functions:verify:bellCopy
firebase deploy --only database
```

## The new function `officeBell` (POST JSON, `Authorization: Bearer <sync key>`, same key as billPull)
| Request | Reply |
|---|---|
| `{ "action": "where" }` | `{ "ok": true, "url": "https://…firebasedatabase.app/bell/<bellId>.json" }` |

- The id is random (32 bytes), kept in `verifyServer/secret` as `bellId` + `bellFor` (the hash of the sync key it was made for).
- A new sync key makes a new id at the next call and deletes the old one.
- Wrong key 401, too many tries 429, same as `billPull`. The address is a secret: do not log it, do not show it in the app.

## Cost
- Firestore: about 1 read per 5 busy minutes (the id is kept in memory). No extra writes in Firestore.
- Realtime Database: one tiny record and one connection.
- Functions: `bellOrders` and `bellWork` run once per write in `orders` / `activityLog`, like the `mirror` triggers.

## Test
1. `officeBell` without a key → 401. With the sync key → an address ending in `.json`.
2. Open that address in a browser → three numbers, nothing else. Change one letter of the id → `null` (never another record).
   The address without the id (`…/bell.json`) → "Permission denied".
3. Send a test order for bill → `orders` gets a newer number within 2 seconds. Office Pro shows "New order from OMS".
4. Office Pro fetches it (ack) → `orders` does **not** change again.
5. Book one Filling entry → `work` changes. Change a party's city → `copy` changes.
6. Turn the bell functions off → Office Pro goes back to asking every few minutes by itself. Orders are not lost.

## Reply needed for Office Pro
1. The `officeBell` address, if it is not `https://asia-south2-oms-m-a-products-india.cloudfunctions.net/officeBell`.
2. Anything you changed in `bell.js`.

## What the owner does after the deploy
Nothing. Office Pro finds the bell by itself within 30 minutes, or at once when it is opened again.
Settings → OMS then shows **"Connected: OMS tells Office Pro at once"**.
