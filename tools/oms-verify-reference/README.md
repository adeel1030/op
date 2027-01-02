# oms-verify reference (read-only copy)

The live code is on the owner's PC: `D:\OMS\OMS User Files\oms-verify\` (was `Desktop\OMS\oms-verify\` until 21/12/2026; deployed by the owner, never from here).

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
  Deployed 21/12/2026 (owner, `BATCH-GST-DEPLOY.bat`).
- ROUND 175 (preview200): `list` ORDERs also carry `status` and `gstReady` (status packed / processed); `billed` type gst is refused
  (409, `code` challan-first / not-ready) before the Challan or before Ready to Dispatch; `billed` type challan also sets `booked: true`
  and deletes `bookWas` (the Challan books the order in OMS). Deployed 21/12/2026 with ROUND 173 (`BATCH-GST-DEPLOY.bat`).
- Backup of the files before ROUND 168: `Desktop\OMS\_purani-files\oms-verify-backup-2026-12-19-before-billPull\`.

- ROUND 180 (preview205): `mirror.js` = `oms-verify/functions/mirror.js`, the read-only copy for Office Pro. Registered in `functions/index.js`
  as `mirrorOrders` / `mirrorCustomers` / `mirrorItems` (Firestore triggers → `mirrorLog/{col}_{id}` = {col, id, at, del}, written only
  when a field of the copy changed), `officeMirror` (POST, `Bearer <read key>`: ping / stock [withItems] / full / changes) and
  `mirrorNewKey` (admin callable; `mapr_` key, hash in `verifyServer/secret.mirrorKeyHash`; `{off:true}` turns it off).
  `makeMirror(db, core, requireAdmin)`. Rules: `match /mirrorLog/{id} { allow read, write: if false; }`. Deploy: `MIRROR-DEPLOY.bat`
  (backup `_purani-files\oms-verify-backup-2026-12-21-before-mirror\`). The contract given to Office Pro: `office-software-mirror-answers.md`
  (copy here; the owner's copy is in `D:\OMS\OMS User Files\`). Emulator test `mirror-test.js` (copy it to `t/mirror.js`): 39 checks, passed 21/12/2026.

- ROUND 182 (preview207): `work.js` = `oms-verify/functions/work.js`, Cloud Function `workPull` (Tally: Filling / Packing). Registered in
  `functions/index.js`: `exports.workPull = require('./work')(db, core).workPull;`. Same sync key as `billPull`. POST
  `list` (activityLog filling / packaging with `tallyWant == true`, oldest first, max 200, `more`; sets `verifyMeta/status.workPull`),
  `ack {ids, revs}`, `booked {ids, no, revs}` (one Stock Journal for several entries; `tally.n` = how many), `undone {ids, revs}`, `note {ids, text}`.
  Fields on the activityLog entry: `tallyWant`, `tallySent {at, by, byName, rev, op:'book'|'undo', how}` (admin phone), `tallyTook`,
  `tally {no, at, n, rev}`, `tallyMsg` (function). Rules: `match /activityLog/{id}` -- non-admins may not create / change the tally
  fields, and may not edit or delete an entry once `tallySent` is on it (`activitylog-rule.test.rules` is a compact copy).
  Deploy: `WORK-DEPLOY.bat` (backup `_purani-files\oms-verify-backup-2026-12-21-before-work\`). Office Pro prompt:
  `office-software-stock-journal.md`. Emulator tests: `work-test.js` (copy to `t/work.js`, work.js in functions/): 32 checks;
  `activitylog-rules-test.js` (copy to `t/al.js`, rules `t/al.rules`, project `demo-oms-al`): 10 checks. Both passed 21/12/2026.

- ROUND 186 (preview211, order form round134): `form.js` = `oms-verify/functions/form.js` (its read-only copy is the ORDER repo's
  `reference-functions-form.js`). `formCatalog` leaves out catalog items with `webHide: true` (OMS Catalog: "Don't show on the order
  website") and sends no hide field; `formLastOrder` skips them; `formTrack` is unchanged (the customer's own order shows every item).
  Deploy: `FORM-HIDE-DEPLOY.bat` (`functions:verify:formCatalog,functions:verify:formLastOrder`; backup
  `_purani-files\oms-verify-backup-2026-12-23-before-webHide\`). Emulator test `form-test.js`: 6 checks, passed 23/12/2026.

- **Office Pro bell (deployed 28/12/2026 by the owner):** `bell.js` = `functions/bell.js` (written by Office Pro's session, 4 weak points fixed here:
  see `office-software-bell-answers.md`; the original note is `office-software-bell.md`). `officeBell` (POST `where`, sync key) + triggers
  `bellOrders` / `bellWork` / `bellCopy` write three times {orders, work, copy} to the Realtime Database `bell/{64 hex}`; id in
  `verifyServer/secret` (`bellId`, `bellFor`). `database.rules.json`: only a known id can be read. `BELL-DEPLOY.bat` runs `BELL-SETUP.js`
  (checks, backup, adds the bell to `index.js` + `firebase.json`; safe to run again). Emulator test `bell-test.js` (copy to `b/bell.js`, with
  `test.rules`, `database.rules.json` and a `firebase.json` with firestore 8086 + database 9001; `--only firestore,database`): 37 checks.

- **Work list by the manager (ROUND 203):** `worklist-rule.test.rules` = the `attendanceSettings` line of the owner's `firestore.rules`; test `worklist-rules-test.js` (copy to `t/wl.js` + `t/wl.rules`): 14 checks, passed 29/12/2026. Deploy: `oms-verify\WORKLIST-DEPLOY.bat` (rules only).
- **Attendance on the factory Wi-Fi (ROUND 205, preview230):** `attend.js` = `functions/attend.js`, registered in `functions/index.js`: `const att = require('./attend')(db, requireAdmin); exports.attMark = att.attMark; exports.attWifi = att.attWifi;`. Rules: `selfMarkAllowed()` in the attendance create rule + `attWifiServer` closed (`attendance-rule.test.rules` = a compact copy). Deploy: `oms-verify\ATTENDANCE-WIFI-DEPLOY.bat` (backup `_purani-files\oms-verify-backup-2026-12-29-before-attWifi\`). Emulator tests: `attend-test.js` (copy to `t/attend.js`) 41 checks, `attendance-rules-test.js` (copy to `t/at.js`, rules `t/at.rules`) 11 checks, passed 29/12/2026.
- Deploy .bat files that were already run are in `oms-verify\_ho-chuke-bat\` (29/12/2026).

## Tests (Firestore emulator, Java needed)
Put `bill.js` in a `functions/` folder with `firebase-admin@12.7.0 firebase-functions@6.6.0 firebase-tools @firebase/rules-unit-testing@3 firebase@10`,
and these files in a sibling `t/` folder with a `firebase.json` (`firestore.rules` = `test.rules`, port 8085). Then from `t/`:

```bash
../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node run.js"   # rules-test.js: 10 checks
../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node fn.js"    # billpull-test.js: 32 checks
../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node mirror.js" # mirror-test.js: 39 checks (mirror.js in functions/)
../functions/node_modules/.bin/firebase emulators:exec --only firestore --project demo-oms "node work.js"   # work-test.js: 32 checks (work.js in functions/)
```
(The test files were named `run.js` / `fn.js` / `test.rules` there.) Both passed on 19/12/2026.
- **Attendance by face + live camera (ROUND 209, preview234):** `face.js` = `functions/face.js`, registered in `functions/index.js`: `exports.attFace = require('./face')(db, requireAdmin).attFace;`. `attend.js`: `attMark` answers `why:'cam'` when `faceOn` and `attCamOnly` are on. Rules: `selfMarkAllowed()` + `match /camLive/now` (in `attendance-rule.test.rules`). Emulator tests: `face-test.js` 43 (with ROUND 210), `attend-test.js` 41, `attendance-rules-test.js` 21, passed 30/12/2026. Deploy: `oms-verify\FACE-DEPLOY.bat` (backup `_purani-files\oms-verify-backup-2026-12-30-before-face`).
- **"Not coming today" (ROUND 212, preview237):** `attend.js` and `face.js` replace a self-made absence (`selfAbsent`) with the present mark (`wasAbsent` = its time); `attendance-rule.test.rules`: `selfAbsent`, `ownDayDoc`, create of the own absence always, update own absence → present only where `selfMarkAllowed()`. On the PC since 30/12/2026, to be deployed by the owner with `ABSENT-DEPLOY.bat`. Tests now: rules 29, `attend-test.js` 45, `face-test.js` 44 (firebase-tools needs Java 25; with Java 21 start the emulator jar itself: `java -jar cloud-firestore-emulator-*.jar --host 127.0.0.1 --port 8085` and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 GCLOUD_PROJECT=demo-oms node …`).
- **Photo of the mark (ROUND 210, preview235):** `face.js` also exports `attPhotoClean` (`onSchedule`, 11:55 PM Asia/Kolkata, region asia-south1); `index.js`: `const face = require('./face')(db, requireAdmin); exports.attFace = face.attFace; exports.attPhotoClean = face.attPhotoClean;`. Rule: `match /attPhotos/{id} { allow read, write: if false; }`. Same `FACE-DEPLOY.bat`.
- **Test faces (ROUND 217, preview242):** `face.js` `enrol` with `test:<name>` keeps a face with no login (`test_<slug>`, `t:1`, `attendanceSettings/current.faceTests`); `mark` answers `{ok:true, test:true, name}` for it and writes nothing; `faceTestUntil` lets a test face be answered outside the marking time; `remove` of `test:<slug>`. `face-test.js` 54. Deploy: `FACE-TEST-DEPLOY.bat` (attFace only).
- **Face fixes (ROUND 218, preview243):** `face.js`: `enrol()` shared by the admin and the TV; `{a:'enrol', tv:true, dev, at, d}` from an allowed TV saves the face of the admin's job `attendanceSettings/current.faceEnrol` (done / last carry the job's `at` as `j`); a clear mark (< .40) keeps one picture of the TV in the person's `l` (last 4, compared together with `d`); `attWifiServer/faceLog` (today, last 60): unmatched marks and `{a:'stuck'}` from the TV, read by the admin with `{a:'log'}`. `face-test.js` 79. Deploy: `FACE-TV-DEPLOY.bat` (attFace only).
- **Carton stock (ROUND 221, preview246):** rules only (no function). The owner's `firestore.rules`: `match /cartons/{code}` update for staff limited to stock→order, stock→open and order→stock (own, packed cases) with fixed fields, no delete of a packed case by staff; new `match /cartonShelf/{key}` and `match /cartonChecks/{id}` (manager / admin). `cartons-rule.test.rules` = a compact copy. Emulator test `cartons-rules-test.js` (copy to `t/ct.js`, rules `t/ct.rules`, emulator jar started by hand on 8085): 30 checks, passed 02/01/2027. Deploy: `oms-verify\CARTON-DEPLOY.bat` (backup `_purani-files\oms-verify-backup-2027-01-02-before-cartonStock`).
- **Carton scan on the order (ROUND 222, preview247):** rules only. The orders update rule gets one more branch: `canEntry('entry_carton_scan') && affectedKeys().hasOnly(['ctnScan'])` (also in `orders-rule.test.rules`). `rules-test.js` (with `orders-rule.test.rules` as `test.rules`): 14 checks, passed 02/01/2027. Deploy: `oms-verify\CARTON2-DEPLOY.bat` (backup `_purani-files\oms-verify-backup-2027-01-02-before-ctnScan`).
- **Labels counted by any scanner + open reason (ROUND 223, preview248):** rules only, in the same `CARTON2-DEPLOY.bat`. activityLog update: `canEntry('entry_carton_scan') && affectedKeys().hasOnly(['ctn'])` (in `activitylog-rule.test.rules`; `activitylog-rules-test.js` 13); cartons stock→open may carry `openWhy` (`cartons-rules-test.js` 31). Passed 02/01/2027.
- **Manager fixes labels (ROUND 224, preview249):** rules only, same `CARTON2-DEPLOY.bat`: cartons update for `canEntry('entry_carton_fix')` (item / pieces / batch + edit fields, own name). `cartons-rules-test.js` 36, passed 02/01/2027.
