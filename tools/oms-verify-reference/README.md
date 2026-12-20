# oms-verify reference (read-only copy)

The live code is on the owner's PC: `Desktop\OMS\oms-verify\` (deployed by the owner, never from here).

- `bill.js` = `oms-verify/functions/bill.js` (ROUND 168, Cloud Function `billPull`). Registered in `functions/index.js`:
  `exports.billPull = require('./bill')(db, core).billPull;`
- Rules change (ROUND 168): `'billWant','billSent','billPay'` were added to two lists in `match /orders/{orderId}` of `firestore.rules`:
  the processed-lock exemption list and the `canEntry('entry_order_stage')` list. `orders-rule.test.rules` is a compact copy of that rule for the emulator.
- Deploy: the owner runs `oms-verify\BILL-DEPLOY.bat` (npm install, `firebase deploy --only functions:verify:billPull`, `firebase deploy --only firestore:rules`).
- ROUND 171 (preview196): `billed` takes an optional `total` (the bill's grand total in rupees, a number; stored as
  `billDone.{gst|challan}.total`, rounded to paise; the order card shows it). `'bookWas'` was added to the processed-lock list
  (a dispatched order that was edited after booking can be booked again, which deletes `bookWas`). Deploy: `oms-verify\BILL-TOTAL-DEPLOY.bat`
  (backup `_purani-files\oms-verify-backup-2026-12-19-before-billTotal\`).
- ROUND 173 (preview198): `list` items also carry `batch` (the OMS batch number, "045 / Dec 2026", '' when none) from `billPay.items[].batch`.
  NOT deployed yet: copy this `bill.js` to `oms-verify/functions/bill.js` and deploy `functions:verify:billPull` (owner).
- ROUND 175 (preview200): `list` ORDERs also carry `status` and `gstReady` (status packed / processed); `billed` type gst is refused
  (409, `code` challan-first / not-ready) before the Challan or before Ready to Dispatch; `billed` type challan also sets `booked: true`
  and deletes `bookWas` (the Challan books the order in OMS). NOT deployed yet (with ROUND 173): copy `bill.js`, deploy `functions:verify:billPull`.
- Backup of the files before ROUND 168: `Desktop\OMS\_purani-files\oms-verify-backup-2026-12-19-before-billPull\`.

## Tests (Firestore emulator, Java needed)
Put `bill.js` in a `functions/` folder with `firebase-admin@12.7.0 firebase-functions@6.6.0 firebase-tools @firebase/rules-unit-testing@3 firebase@10`,
and these files in a sibling `t/` folder with a `firebase.json` (`firestore.rules` = `test.rules`, port 8085). Then from `t/`:

```bash
../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node run.js"   # rules-test.js: 10 checks
../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node fn.js"    # billpull-test.js: 32 checks
```
(The test files were named `run.js` / `fn.js` / `test.rules` there.) Both passed on 19/12/2026.
