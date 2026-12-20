# OMS staff app — handover (repo `op`, branch `firebase`)

Owner: Adeel (M A Products INDIA, an oil company: filling, packing and dispatch).
Live site: **staff.maproductsindia.com**. GitHub `adeel1030/op`, branch **`firebase`**. The live file is `index.html`.
A push to `firebase` goes live, so **ask the owner "push kar doon?" and wait for a yes before every push.**

## 1. Working with the owner
- Reply in **Hinglish**, short. He reads on a phone.
- Always write the company name in full: **"M A Products INDIA"**.
- **Plan first.** For anything visual, show **screenshots** (old vs new) before he decides.
- **Nothing may break.** Run the full test kit (section 5) on the new build and compare with the previous build.
- **Keep Firestore reads to a minimum.** Store new settings in `attendanceSettings/current`. Every device already listens to that doc, so a new setting there costs 0 extra reads. Do not add new listeners or collection reads unless there is no other way.
- When you deliver, send only the changed files and say "Firebase rules / indexes unchanged" (or what changed).
- Date format everywhere: `DD/MM/YYYY (Ddd)`, e.g. `17/12/2026 (Thu)`. Time format: `hh:mm AM/PM`. Use the helpers `fmtDDMMYYYY`, `fmtAmPm`, `fmtDate`, `fmtDMY`, `fmtTime` and `dispatchPlanDayLabel`.
- Use sub-agents sparingly.
- Security:
  - Never type passwords, API keys or tokens. Firebase / GitHub logins are done by the owner.
  - Never commit `.env*`, `*.key`, `*.pem`, `serviceAccount*.json` or `.runtimeconfig.json`. If you find such a file, only tell him its name and never show what is inside.
  - Keep his email private.
- **Keep this file current (owner's standing rule):** after every big change, update `CLAUDE.md` in BOTH repos (`op` and `order`) in the same push: the new build id, what changed (section 7), new helpers or settings (section 3), and open ideas (section 6). The next session only knows what is written here.
- This repo is served as the website. `_config.yml` keeps `CLAUDE.md` and `tools/` off the site (Jekyll `exclude`). Keep that file, and add any new non-site file or folder to its list.

## 2. What the app is
- `index.html` is one big file of about 2.8 MB: vanilla JS + CSS, a Firebase (Firestore) PWA.
- Firebase project: `oms-m-a-products-india`, functions region `asia-south2`.
- **Firestore rules, indexes and Cloud Functions are NOT in this repo.** They live in the owner's PC folder `Desktop\OMS\oms-verify\` (firestore.rules, firebase.json, functions/). If a change needs a rule change, tell him exactly what to change. He deploys it himself.
- The order form (order.maproductsindia.com) is a separate site and repo. See its own CLAUDE.md.

Build id: `const APP_BUILD = "2026-12-17-firestore-previewNNN"`. Bump NNN on every change and add a short `// ROUND x` note. **The current build is preview198** (ROUND 173, 20/12/2026). The repo's `index.html` is now the source of truth.
- **Also bump `<meta name="app-build" content="...">` at the top of the file to the same value.** Phones read that meta (first 4 KB, Range request) to decide whether to show the update window. If it lags behind `APP_BUILD`, phones are never offered the new version. The handover file had it stuck at preview175; it was fixed when preview179 went live.
- **Every build that changes something users see gets a `WHATS_NEW` entry** (top of the list, `build:'previewNNN'`, date, 1-3 short lines with an `OI` icon, and the Hindi + Urdu text added to both dictionaries). The window after an update lists every entry newer than the phone's last build (`whatsNewSince`, by number), so a missing entry means users never hear about that change. `r155test` checks the list.
- `index.html` is stored with CRLF line endings. Keep CRLF, or the git diff becomes the whole file.

## 3. Code map (search these names)
- **State and render:**
  - Global state is `S`.
  - `render()` rebuilds a view. `scheduleRender()` coalesces calls. `lastRenderedHtml` / `lastRenderedView` skip identical HTML.
- **UI helpers:** `showModal(html, extraClass)`, `closeModal()`, `showConfirm(msg, onYes, opts)` (callback style), `showToast`, `showAlert`, `oi(name)` for icons, and `esc()`.
- **i18n:**
  - `t('English text')` looks the text up in the `hi` and `ur` blocks. Add new keys right after the line `"  hi: {\n"` and the line `"  ur: {\n"`. Include the newline in the search, because `"  hi: {"` alone matches twice.
  - Do not give generic words odd translations.
- **Settings:** `saveMachineSettings(patch)` merges into `attendanceSettings/current`. It is admin only (rules).
  - Plan rules: `planShiftStart/End`, `planLunchAt`, `planBreakMin`, `planRestMin`, `planRates`, …. Read them through `planRules()`.
  - ROUND 156 plan rules: `planBulk`, `planBulkFast` / `planBulkNormal` (batch in days), `planFastDays` / `planFastOrders`, `planSlowDays` / `planSlowOrders`, `planCoverDays`, `planCrewOne`, `planMachWeek`, `planChangeMin`.
  - ROUND 157: `planApproveHour` (default 19 = 7 PM) and `planPins` (an ARRAY of `{day, rows:[{k,q,v,b,t}], off:[keys], ok:{at,by,auto}}`, kept for today and later only, at most 6 days). It is an array on purpose: `set(merge)` would merge a map and old days would never go away.
  - Machines: `machines[]`, `machineDown`, `machineService`, `machineRun`.
  - ROUND 158: `rawCanL` = map {raw oil category: litres in one can}; 0 = not kept in cans. Missing keys fall back to `RAW_CAN_DEFAULTS` (olive 35, jasmine 20, sesame 25, neem / castor / flaxseed / kalonji 50; the rest none). Read it with `rawCanL(cat)`.
  - Other: `planLearned`, `planSnap`, `staffSkills`.
  - TV: `tvMsg` + `tvMsgs` (the TV message) and `tvPrefs` (per-TV settings, see below).
- **Production plan:**
  - Main function: `buildProductionPlan(day)`.
  - Speeds: `ppAutoRates`, `ppRateFor`, `machineRateFor`, `machineCanFill`. Learned speeds are kept in `planLearned`.
  - Machines are New Filling (olive oils), Old Filling (other oils), Automatic (200 mL) and Pneumatic (500 mL / 1 L). Castor oil is filled by hand only.
  - **ROUND 156 logic** (in `buildProductionPlan`):
    - **Sales:** `ppSales30()` (from `S.orders`, no new reads) gives pieces, number of orders and the biggest order per item. `ppEffQty` caps one big order at 3x the usual order; an item with only 1 order counts half. `ppClassOf` returns fast / normal / slow (fast needs BOTH enough days of work a month AND enough orders). `ppSalesList()` feeds the list in the rules card.
    - **Low stock with no open order:** one bulk unit per item (`u.bulk`, `u.batch`, `u.cls`). The batch is fast `planBulkFast` days or else `planBulkNormal`, capped at `planCoverDays` of sales, and never less than the need. `placeBulk` puts it on ONE line on ONE day. Only the shelf need is packed (`u.packAfter`). An item an order needs is filled only to the need.
    - **Crew A** (Manual, New Filling, Old Filling): with `planCrewOne` they share one pool of hours (`left.fill`) and one time line (`'_team'`).
    - **Crew B** (machines ticked `shared` = Automatic, Pneumatic; their own people): `dayMach[d]` picks one machine per day. A machine already running today stays today. Otherwise it picks the most urgent order work; without urgent work it runs only for half a day of work or more. Each machine runs at most `planMachWeek` days a week (Mon–Sun; past runs come from `activityLog`). `lineOf(key)` makes an item B when a B machine can fill it. A B item waits for its machine's next day when that comes before its deadline (`dlOf`), else crew A does it.
    - **Changeover:** `planChangeMin` per item per line per day (`putOn`, `chgSeen`), added to row hours.
    - Packing of an after-filling row can start once ITS pieces are filled (`readyAt` = {st, end, q}).
    - The plan returns `dayMach` and `bWeek`; `ppBDayHtml` shows the machine of the day. Settings UI: `ppBulkRulesHtml`.
  - **ROUND 157: edit + approval.**
    - A day with a `planPins` entry keeps its rows. Their hours are reserved first (`buckets`), less what was filled since the row was saved (`t` = pieces done when it was saved, today only). Units use them first (`usePins`). Rows that no unit needs now stay as extra rows. A pinned B machine forces `dayMach`.
    - `off` = the admin took that item off that day.
    - An approved (`ok`) day takes no new low-stock work.
    - New orders go into the time that is left. On an order's LAST possible day (`d === dl`), `preempt` cuts batch rows (`b:1`) on the same line, and `plan.cuts` shows that.
    - UI: `ppApprovalHtml` (card on the day tabs), `openPlanEdit(day)`, `ppApproveDay(day, auto)`, `ppSavePinDay`, `ppLineOpts`.
    - `syncPlanApprove` (admin phone, 20 s loop) approves the next working day by itself once it is past `planApproveHour`.
    - The home card reminds the admin. Row tags: `prp-pin`, `prp-fresh`.
  - **ROUND 158: quantities + waiting for filling.**
    - Filling shows pieces only, packing shows cases + pieces (`ppQtyText(r, lane)`, `ppQtyHtml(r, lane)`). This applies on the plan, TV, work-by-person and WhatsApp.
    - Packing lists only what is already filled. After `group()`, pack rows with `afterFill` pieces are changed:
      - An urgent row (late / prio ≤ 2) keeps its qty, with `r.waitFill` = the pieces still to fill. Its hours and slot cover only the ready part, and it gets the tag "⏳ Waiting for filling".
      - Any other row drops the waiting part. That part is counted in `days[i].packWait {n, q}` (the note under Pack).
      - `totals.pack` = ready pieces only. `assignWork` gives out only the ready part.
      - The engine (lanes, `readyIdx`, ETA) is unchanged.
  - **ROUND 163: today's plan follows attendance** (setting `planStaffAdj`, default on; Planning rules → Machines and crews).
    - `ppStaffCalc()`: from today's attendance (absent / leave = 0, half day = 0.5, not marked = here). Filling crew = staff whose skills have `f`, packing crew = `p`. `noOp` = machines whose operators (`sk.m`) are all away. No attendance marked yet = no change.
    - `ppStaffToday()`: admin / managers (mark-others permission) / TV compute it themselves; other phones (no team attendance) read `attendanceSettings/current.planStaffNow` (only when its `day` is today). `syncPlanStaff()` (admin 20 s loop) writes `planStaffNow` only when it changes.
    - In `buildProductionPlan`, ONLY day 0 when it is today: `left.fill[0] = h0 * fk`, `left.pack[0] = h0 * pk`; `opOff(id, 0)` keeps a no-operator machine out (B day pick, A machines in `takeFill` / `placeBulk` / `preempt` / pins). `group(..., d0)` divides day-0 row hours by the factor, so slots stretch and the speed shown drops (B machines and, without `planCrewOne`, A machines keep their speed). Tomorrow and later stay full. ETAs follow (admin `syncOrderEtas`).
    - Plan returns `staff`; the plan card shows the `.prp-staff` note (`ppStaffNoteText`).
  - **ROUND 164: plan sanity (owner: "shift se upar kyu", "120 L chahiye to 360 L kyu", "stock hai to buy kyu").**
    - Pins reserve hours ONLY while the day's pool has room. Kept rows go in order: order work (by `prio`, then dispatch date, `keyRank`), then low stock, batch (`b`) rows last. A row that partly fits keeps the fitting pieces; the rest is in `plan.moved[d]` ({key, q}, days 0–1) and goes to the next days through the normal placement. `ppApprovalHtml` shows it (`.prp-moved`, red).
    - Oil: `need[]` / `total` / `shortAll` / `shortDay0` are for accepted orders only. `newO` = orders not accepted (`u.pending`), `stock` = low-stock / extra rows; `shortFull` = short for all of it. Buy (card, WhatsApp, home, TV) still uses `shortAll` / `shortDay0`. `fmtCansL(ml, cat)` = "8 cans + 30.00 L = 310 L" ("0 L" for nothing). Card label "for orders", info line `.prp-oilx`.
    - Speeds: `ppNearSize(v, size)` (0.5x–2x of the size speed; no size speed = ok). `ppAutoRates` `byItem` needs entries on 2+ days AND near its size; saved `planLearned` item speeds are checked the same way in `ppRateFor` and `machineRateFor`.
    - Rows keep `r.chgH` (changeover hours); `ppSlotHtml` speed = pieces / (hours − chgH) and shows "+N min changeover".
  - **ROUND 165: work factor + smart changeover** (agreed plan, round 1 of 3: next 166 = transport time 7 PM + late-order list + real dispatch day at accept; 167 = auto min-stock suggestions + "Kyun?" button + weekly scorecard).
    - Settings: `planEffMode` ('auto' / 'fix' / 'off'), `planEffFix` (%, default 85), `planChgSize` (same oil, other size, default 10 min), `planChgOil` (other oil, cleaning, default 30). `planChangeMin` is no longer used.
    - `planDayLog` (array, last 21, in `attendanceSettings/current`): {d, ef, ep (factor used), rf, rp (done ÷ plan, in hours at today's speeds), ff, fp (the plan filled the shift), dn (machine down), sa (attendance correction), fin}. `ppDayLogEntry(snap, fin, prev)` builds it from `planSnap` + `ppDaySums`. Written by the admin phone: `syncPlanDayLog()` after the shift end (once, fin 0) and inside `syncPlanSnap()` the next morning (final, same write). `planSnap` now also keeps ef, sf / sp, ff / fp, dn; `setMachineDown(on)` sets `planSnap.dn`.
    - `ppEffNow(PR)` → {f, p, mode, nf, np}: auto = average of (ef × min(1.15, rf)) over the last 10 good days (not dn, ff set, rf ≥ 0.3), needs 5, clamped 0.6–1. In `buildProductionPlan`: pools (`left`, `aPool`, B `cap`, batch size) × EF; `group` divides row hours by `sk` × EF (`r.sk` kept). Plan returns `eff` and `free` {f, p}. Card note `.prp-eff` (`ppEffNoteText`).
    - Changeover: `chgFor(trk, d, key)` / `chgMark` (first item of a line's day and same oil = size, new oil = oil); `seqFill(rows)` orders days 0–1 filling: urgent tier (late / prio ≤ 2) first, then one oil after another (the oil the urgent part ended on goes first), and sets each row's `chgH` / `chgOil` ("+30 min oil change"; shown minutes = chgH × sk).
  - **ROUND 166: transport time + "May be late" + real day at accept** (round 2 of 3).
    - Setting `planDispatchCut` (hour, default 19 = 7 PM, 8–24; Planning rules → Transport, `#prCut`).
    - In `buildProductionPlan`, day 0 = today only: each pack row keeps `r.oids` and `r.qToday` (pieces for accepted orders due today or earlier). The time that part is packed (or filled, when it waits for filling) is checked against the transport time; an order whose part ends after it goes in `plan.cut.miss` and its units count as ready the next working day (so ETA = next day). Plan returns `cut` {at, last, miss} and `oUnits` (order id → [{key, r, oil, via}]). `.prp-cutnote` above today's Pack rows.
    - `buildProductionPlan(day, {acc:orderId})` plans a pending order as if accepted now (`sim`). `ppIfAccepted(o)` → {day, beyond, hurt:[orders it would push past their day]} (memo `_ppAccMemo`, 30 s, 8 orders). Pending order card: `.ot-eta-acc` "If accepted now, dispatch: …" + `.ot-eta-hurt`. After Accept a toast "🚚 Dispatch: …".
    - `ppLateList()`: accepted orders whose ETA is after their dispatch day (or already past it), with `why` = notsent (ready, not dispatched) / cut (after transport) / beyond / oil (`oUnits` oil short) / mach (machine down) / time; `past` = planned day already gone. `ppLateWhyText`, `ppLateLineText`, `ppLateCardHtml` (`.prp-late`, plan page, admin, max 8). Home card "N orders may be late"; TV `.tv-pshort` "N orders may be late"; Nigrani type `late` (id `late_<oid>_<today>`); `syncLateAlerts()` (in the 20 s loop) shows ONE toast for the new ones, once a day per order (localStorage `oms:lateSeen`), no writes.
  - **ROUND 167: "Why?" + Min stock + Weekly scorecard** (round 3 of 3 of the agreed planning plan; done).
    - `group()` keeps `r.src` = {orderId | '_low' | '_extra': {q, pin, fresh, ow, aF, bulk, batch, cls, pend}}. `ppRowsHtml` puts a `.prp-why` button (`data-pp-why="lane:i"`) on every row; `ppOpenWhy(lane, i)` → `ppWhyHtml(r, lane, plan, d)` (sections For / Why here / How / Waiting: orders + dispatch day, low stock ready / min + batch + class + 30-day sales, prio reason, B machine day, line, speed + source `ppSpeedSrcText`, slot, changeover reason, slower today = work factor × attendance, waiting for filling / oil, today's transport time).
    - Plan tools are 8 now (`PP_TOOLS` + `mins`, `week`). Settings `planMinFast` 7 / `planMinNormal` 4 / `planMinSlow` 2 (days of sales, 0–30). `ppMinSuggest(days)`: from `ppSalesList()` (eff / 30 a day × days of its class), rounded up to whole cases only from half a case; items with a min but no sale in 30 days suggest 0 (not ticked). `diff` = no min yet / none needed / > 25% off. `ppMinHtml` / `bindMinStock`: ticked rows → `S.lowStock.ready` (`safeSet('app:lowStock')` = the stock doc, `syncStockTasksFromAlerts`), changed days → `savePlanRules`. Badge "N to change".
    - `ppWeekScore(off)` (off 0 = last 7 days, 1 = the 7 before): dispatch on time (processed orders, sent day ≤ `dispatchOn`), plan done = avg `planDayLog` rf / rp (machine-down days left out), made (activityLog, last 7 days only), down days, days with fewer people (`sa`). `ppWeekHtml` (tiles with ▲▼, day bars, late list), `ppWeekText` (WhatsApp), `bindWeekScore`. Badge = on-time %.
  - Time slots come from `slotDay`. The admin phone runs `syncOrderEtas`, `syncMachineRun`, `syncPlanLearned` and `syncPlanSnap` every 20 s (`scheduleEtaSync`).
  - The planning tools are 6 buttons that open modals: `PP_TOOLS`, `openPlanTool(k)`, `ppToolDone()`.
  - **ROUND 172: one item = ONE line a day** (owner: "same day ki planning me 1 hi item 2 bar q" — Zeytin Green 1L was 43 pc on Pneumatic + 77 pc by the team the same day). In `buildProductionPlan`: `home[d|key]` = the line an item uses on day d (set by `takeFill`, `placeBulk`, pins); `keyLeft` (open order pieces per item), `dueLeft` / `mustBy(key, d)` (pieces due by day d), `usedFor`, `capLater(L, key, a, b)` (what its lines can still take on days a..b), `lineOpts`, `fitOn`, `cutRoom`. `lineFor(L, d, key, qty, dl, ord)`: home line if set; a line with its own people (the B machine of the day; with `planCrewOne` off any machine) first when it takes all of the item's work due that day, or, with time to spare, what it can when the rest still fits by the deadline; a B item waits for its machine's day only when that comes in time and the rest still fits; else the line that takes all of the item; else (last day) the line with most room incl. batch pins it may cut (`preempt` cuts only on that line). What does not fit goes to a later day (may show in "May be late"), never a second line the same day. The Later lists merge one row per item (`group(..., byKey)`). Test `r172test.js` (17), screenshots `shot172.js FILE OUTPREFIX`.
- **Tally bills (ROUND 168)** (OMS → office (PDF) software → Tally).
  - Settings `billOn` (default off; nothing is written until the admin turns it on, after BILL-DEPLOY.bat) and `billAuto` (default on) in `attendanceSettings/current`. Card on Document Verification: `billCardHtml(st)` (`#vtBillCard`, `#vtBillOn`, `#vtBillAuto`; last fetch from `verifyMeta/status.billPull` {at, n, waiting}).
  - Order fields (on the order doc, no new collection): `billWant` (true = waiting), `billSent` {at, by, byName, rev, sig}, `billPay` {party {name, gstin, city, address, phone, transport, omsDiscountPct}, items [{sku, name, size, category, qty, caseSize, mrp}], note} — written by the phone. `billTook` {at, rev} and `billDone` {gst|challan: {no, at, rev, total}} — written only by the function (`total` = the bill's grand total in rupees, ROUND 171; optional in the `billed` call).
  - ROUND 171: the admin's order card shows no MRP / Net any more: `orderValueHtml(o)` shows "Approx. ≈ ₹…" (MRP less the party discount) until a bill total comes, then "Challan ₹X · GST bill ₹Y" (`orderBillTotals(o)`); plain text (print / exports, `orderValueHtml(o, true)`) is unchanged.
  - `billPayFor(o)` (from `liveCustomerFor`, `findItem`, `orderNoteText`), `billSig(pay)` (party name + GSTIN + items sku/qty; not note / transport / MRP), `billFields(o, force)` (rev + 1 when the sig changed; null when sent and unchanged unless forced), `billState(o)`, `orderBillHtml(o)` (`.ot-bill` chip: waiting / taken / "Billed: GST 123 · Challan 45" / "Changed after sending"), `sendOrderForBill(id, auto)` (its OWN merge write, so a packing write never fails because of it), `billSendClick(id)` (waiting + unchanged = toast; billed = confirm). `billCanSend(o)`: billOn + `canMoveOrderStage` + status processing / ready / packed / processed. Button `data-bill-send` on the tile. Auto send (`billAuto`): ROUND 169 puts the bill fields in the SAME write as the packing fields in `markOrderPacked` (one order change, so each listening phone reads it once); if that write is refused, the packing fields are saved alone with `saveOrderStageFields`; while an order save is in flight it falls back to `sendOrderForBill(id, true)`.
  - Cloud Function `billPull` (owner's `oms-verify/functions/bill.js`, reference copy + emulator tests in `tools/oms-verify-reference/`): same sync key as `verifySync`; `list` (≤50, oldest `billSent.at` first, `more`), `ack` (ids ≤100, optional `revs`; skips a newer rev; update with `lastUpdateTime` precondition), `billed` (type challan / gst, no). Rules: `'billWant','billSent','billPay'` added to the processed-lock list and the `entry_order_stage` list. Deploy: owner runs `oms-verify\BILL-DEPLOY.bat`.
- **Order booking (ROUND 170):** Daily Work → Book (`toggleEntryBooked`) and "Book all remaining" (`dwBookAllBtn`) book any order in ONE click; the item-by-item billing checklist (`CHECKLIST_MODES.book`, `bookChecked`) is no longer asked for (owner: "Order book bs single click, har item k hisab se nahi"; the office software makes the challan / bill now). The packing checklist (`pack`, 3+ items before Ready to dispatch) is unchanged.
  - **ROUND 171: edit after booking.** Saving an edit of a BOOKED order stores what was booked in `bookWas` {at, by, p (party), items:[{k,q,n}]} (`bookSnapOf`; a second edit before booking again keeps the first) and the order is unbooked. `bookDiff(o)` → {add, chg, del, party, n}; Daily Work shows the new / changed (`<s>×old</s> → ×new`) / removed items and "Party was" highlighted (`bookDiffLinesHtml`, `bookDiffTagHtml`, `.dwr-hl/.dwr-add/.dwr-chg/.dwr-del`); the admin tile says "Changed after booking — book it again in Daily Work" (`.ot-rebook`). Booking (one or all) deletes `bookWas`. Rules: `'bookWas'` is on the orders processed-lock list (owner's `firestore.rules`).
- **Batch numbers (ROUND 173)** (owner: "jo b chiz pack hogi uska batch number tum khud likh do: 045 / Dec 2026"). The number per product (`it.cat`, all sizes share it) comes from the old Batch Number tool: `batchNumberFor(cat, ts)` = the admin's Jan 2026 reference (`S.batchReferences`, static collection, not on the TV) + months since Jan 2026. New: `batchTextFor(key, ts)` → "045 / Dec 2026" ('' when the product has no reference). A packing entry saves it as `batch` (`openPackagingModal` shows `#packBatch`; the note box is now "Box marking / note"; older entries kept the batch typed in `note`, still shown as "Batch no-"). Shown in Daily Work (`.dwr-batch`), its print, `activityLabel`. Orders: `orderBatchAt(o)` = packedAt (else dispatchedAt / processedAt) for status packed / processed; `orderBatchText(o, key)` on the tile (`.oti-batch` under the item), the desktop detail pane and the carton scan (`cartonBillHtml`) — derived, no new order field, rules unchanged (note: editing a product's reference changes the batch shown on its old orders). Plan Pack rows get a `prp-batch` tag (month of the row's slot). `billPayFor` items carry `batch` (not in `billSig`). `batchMissingCats()` lists products with no reference in the Batch Number window (admin, `.bt-miss`, `data-bt-pick`). Test `r173test.js` (23).
- **App update check:** `startUpdateChecks` ticks every `UPDATE_CHECK_TV_MS` (2 min, ROUND 170); a TV (`tvModeActive()`) checks each tick and reloads itself 15 s after the window shows; phones still check every `UPDATE_CHECK_EVERY_MS` (10 min) and on re-focus. Each check is a 4 KB Range read of `index.html` (0 Firebase reads).
- **Factory TV mode:**
  - Shown to a `factory_tv` / `tvScreen` login, or to the admin's preview. Main functions: `tvModeActive()`, `renderTvMode`, `tvHtml`, `tvTileHtml`.
  - The TV uses lighter Firestore listeners: `listenerRole()` returns 'tv', with `TV_SKIP`.
  - `renderTvMode` **patches only the changed parts** (`data-tvpart` = head / kpis / today / ahead / side / made). The clock is set by `tvSetClock()`, never inside the HTML. Putting it in the HTML once caused a full TV redraw every minute and flicker on the tablet.
  - Order carousels:
    - Today + Late slide bottom → top. Tomorrow and Later slide right → left.
    - A column moves only when its orders do not fit.
    - Functions: `tvBindCarousels`, `tvCarTick`, `tvDwell()`.
  - **ROUND 159: whole order on one card, plan from the top, new tiles.**
    - `tvTileHtml` renders EVERY item (no 5-item cap). It also builds a 2-column list (`.tv-tbl2` / `.tv-i2`, shown for 6+ items).
    - `tvFitTile(tile, h, w)` makes a card fit its box: as is → compact (`tv-fit1`) → 2 columns (`tv-2col`) → smaller font (floor 0.42, and 0.32 only when still too tall). Memoised in `_tvFitMemo`.
    - `tvSizeAhead()` splits the Tomorrow / Later column by what their biggest card needs (memo `_tvAheadMemo`), with a guard so each keeps room for its biggest card.
    - `tvBindCarousels` calls both. Each carousel stores `data-fit-at` (h x w); `tvCarTick` re-fits when a box size changes (checked every ~2 s, at most every 10 s).
    - Layout: `.tv-body` grid (kpis + `.tv-main` on the left, `.tv-side` spans from the tiles' row to the bottom). Portrait stacks it.
    - Plan side: `.tv-pbox.tv-pfill` (Filling, pc) and `.tv-pbox.tv-ppack` (Packing, cases + pc), each its own `[data-tv-scroll]`; rows are 2 lines (name + qty, then time / party). `.tv-pshort` strip below (oil to buy in cans, items short).
    - Top tiles: own colour `--kc` per tile (`k-disp`, `k-late`, `k-next`, `k-new`, `k-fill`, `k-pack`, `k-pres`, deeper in light theme); `bar()` returns a battery `.tv-batt` (fills bottom → top, `full` / `low`).
  - Change cards and chime: `tvDetectChanges`, `tvNotify`, `tvChime`. Big / small admin message: `tvMsgPhase`, `tvMsgSync`.
  - Control-room look: grid background and corner brackets. Plus:
    - `tvShiftState()` (shift text in the header);
    - `tvIsNight()` / `tvNightHtml()`: night screen from 30 min after the shift until 30 min before it, and all day on holidays. A tap wakes the full TV for 5 min. The admin preview never shows the night screen.
    - `tvBurnShift()`: moves the picture a few pixels against burn-in.
  - **ROUND 161: one TV login on several screens.** `tvPrefs[uid].dev` (1–5, default 3, `TV_DEV_OPTS`), set in TV settings ("Screens on this login at once"). `sessDeviceLimit(username)` (1 for everyone but TV accounts) and `sessValidToks(rec, n)`. The session doc `activeSessions/{username}` gets `toks` = {token: at} (newest N valid, old ones beyond 2N deleted) and `fl` = time of the last Force logout (tokens before it are dead). A 4th screen gives the oldest the usual 5-second choice. `sendHeartbeat` never writes `toks` / `fl`. Staff logins stay one device (ROUND 18). A TV login skips "Tap to Continue" (`startPostLoginSequence` calls `finalizeLogin`).
  - **ROUND 162: smooth on a slow / old TV, message card, header.**
    - `tvLiteMode()` decides light motion: `tvPrefs[uid].anim` = 'auto' (default) / 'full' (Smooth) / 'lite' (Light). Auto = light when `html.no-fgap` (old Chrome), `html.fm-lite` or `navigator.deviceMemory <= 2`. `renderTvMode` toggles `html.tv-lite` (and re-binds the Made-today line when it changes).
    - Under `html.tv-lite`: no endless pulses / glows, order carousels change without sliding (`tvCarApply`), plan boxes jump one row every ~4 s instead of creeping (`tvAutoScroll`), the Made-today line shows the next item every 5 s (`tvCarTick` rotates the first `.tv-mi` in each `.tv-made-g`; `tvBindMadeLine` cancels its Web Animation). Note: the Made-today line runs on `el.animate` (`tvLoop`), not CSS, so `animation:none` alone does not stop it.
    - Big TV message: a card near the top (62vw, top 15vh), text once (max 4 lines), no dark layer, no ticker (`.tv-mode .tvm…` rules).
    - Header: `.tv-top > .tv-when{margin-left:auto}` (also under `no-fgap`), because old Chrome has no `margin-inline-start`. Time first, then the two buttons, at the top right.
  - TV settings: admin opens **Users → 📺 TV settings** (`openTvPrefs`). Saved in `attendanceSettings/current.tvPrefs[uid]`: theme, language, text size, sound, change cards, night screen, and how long each order waits. On the TV, `tvApplyAdminPrefs()` applies them. Theme and sound are applied once per admin save (the TV's own buttons still work). Language always holds.
- **Raw oil in cans (ROUND 158):** `fmtCans(ml, cat)` ("29 cans + 12.00 L"; oils with no can stay in litres) and `buyCansText(ml, cat)` (whole cans, rounded up). Stock → Raw material shows cans. The admin's **🛢 Can sizes** button opens `openCanSizesModal`, which saves `rawCanL`. The purchase modal has a Cans box (`#purCans`): cans × size fills the litres. The plan's oil card uses cans.
- **Old browsers (ROUND 160, Android TV white screen):** the app script must stay at **ES2018** (the level of Firebase 10.14.1 compat, about Chrome 64+). So **no `??`, no `?.`, no `??=` / `||=`, no class fields** in `index.html`; `r160test` checks this. A small ES5 script right before the main script adds polyfills (`Object.fromEntries`, `Array.prototype.flat` / `flatMap`) and a **boot guard**: if `#root` is still empty 6 s after load, it shows "OMS could not start" with the browser's Chrome version, the first error, and the fix (update Android System WebView / Chrome, or TV Bro) instead of a white screen. CSS like `color-mix()` (Chrome 111) or `inset` (87) only degrades the look on old browsers; it does not stop the app.
  - **ROUND 161 (the factory Android TV opened but showed one tile, no orders, words run together):** its browser is Chrome 64–83. CSS rules for it:
    - every `inset:` gets `top/right/bottom/left` right before it, and every `clamp()` a plain value before it (`r161test` checks; write new CSS the same way);
    - the boot script adds `html.no-fgap` (no flex `gap`, Chrome < 84) and `html.no-cmix` (no `color-mix`, Chrome < 111). The TV has margin fallbacks under `html.no-fgap .tv …` (a new TV flex box with `gap` needs a line there) and plain tile / battery colours under `html.no-cmix`.
    - To see it like the TV: download Chromium 72 (`storage.googleapis.com/chromium-browser-snapshots/Linux_x64/612434/chrome-linux.zip`), build a self-contained page (fakedb stub inlined, seed + TV login in a script, external scripts removed) and run `chrome --headless --no-sandbox --virtual-time-budget=12000 --screenshot=…`.
- **CSS:** new CSS goes **right before the first `</style>`**, so it wins over earlier rules.
- **Tablet performance:** no animated `box-shadow`, no `backdrop-filter`, no `mask-image` on moving things, and no infinite glow animations. Weak devices get `html.fm-lite`. Under 6x CPU throttle the TV runs at about 60 fps; keep it there.

## 4. How a change is made (the usual loop)
1. Back up the current file, make the change, and bump `APP_BUILD`.
2. Run the test kit (section 5) and add a small `rNNNtest.js` for the new feature.
3. Take screenshots (Playwright) and show them.
4. Commit. Ask "push kar doon?". Push to `firebase` after the yes.

## 5. Test kit (`tools/oms-test-kit/`)
Headless Chromium with a **fake Firestore** (`fakedb.js`, with `__seed`, `__db` and `__dbStats` {reads, writes, listens}).
`harness.js` → `openOms(file, {viewport})` returns `{ page, ev, login, errs, b }`. Seeded users: `a1` admin, `m1` manager, `p1` packaging, `f1` filling, `s1` sales. The TV user is seeded per test as `tv1`.

```bash
cd tools/oms-test-kit && npm i && npx playwright install chromium
F=../../index.html
for t in r129test r130test r131test r132tv r132tvlist r133test r134tv r135tv r137test r138test r139test r141tv r141plan r141notify r142test r143test r144test r145test r146test r148test r149test r151tv r154test r155test r156test r157test r158test r159test r160test r161test r162test r163test r164test r165test r166test r167test r168test r170test r171test r172test r173test; do echo -n "$t: "; node $t.js $F | grep -E "RESULT|FAIL"; done
node smoke.js $F          # every view renders, no errors
node e2e.js $F a1 phone out.json   # crawler for one role + phone|desk, clicks every button (slow)
node perf.js $F; node perf2.js $F dark; node perf3.js $F a1   # fps under 6x CPU throttle
node shot.js $F out.png 1280 800 dark down   # TV screenshot (modes: light / down / card / msg / night)
```
- All of these passed on preview197 (r171test added in ROUND 171, r172test + `shot172.js` in ROUND 172; on 19/12 at 13:00 UTC with `TZ=Etc/GMT`, r167 with `Etc/GMT-2`). On preview195 (r170test added in ROUND 170; on 19/12 at 12:31 UTC r131 / r157 needed `TZ=Etc/GMT` and r167 `Etc/GMT-2`, the same on preview194). On preview194 (r168test now also checks the one joint write and the fallback; r155test no longer looks for Version 179 / 180 — the window shows the newest 15, so it starts from the 3rd newest entry). Time of day matters: on 19/12 at 07:51 UTC r131, r157, r159 and r167 failed with `TZ=Etc/GMT-10` (17:51, near the shift end) on preview193 and 194 alike; r131 / r157 / r159 passed with `Etc/GMT-5` (12:51) and r167 with `Etc/GMT-7` (14:51, after the 2 PM switch). On preview193 (r168test added in ROUND 168; `shot168.js FILE OUTPREFIX` takes its screenshots; the billPull function + rules have their own emulator tests in `tools/oms-verify-reference/`). On preview192 (r167test added in ROUND 167; r144 now checks the first six tools; `shot167.js FILE OUTPREFIX` takes its screenshots; `r131test` is time-of-day sensitive: after the 2 PM plan switch on a Saturday its "Planned: Today / Tomorrow" check fails on every build — run it before 2 PM local, e.g. `TZ=Etc/GMT-10` when GMT-11 is past 2 PM; `r167test` is the other way round: its low-stock "Why?" check needs a clock after 2 PM, so on 19/12 it failed on preview192 and preview193 alike at 11 AM (GMT-5) and passed at 4 PM (GMT-10)). On preview191 (r166test added in ROUND 166; `shot166.js FILE OUTPREFIX` takes its screenshots). On preview190 (r165test added in ROUND 165; r129, r130 and r138 pin the old 15 min changeover with `planChgSize:15, planChgOil:15` in `oms:planSet`; r156 / r158 / r163 set the new keys; r164 accepts preview189 or later; `shot165.js FILE OUTPREFIX` takes its screenshots). On preview189 (r164test added in ROUND 164; r129 (oil: low-stock oil is apart now) and r141plan (item speed needs 2 days) updated; `shot164.js FILE OUTPREFIX` takes the ROUND 164 screenshots). On preview188 (r163test added in ROUND 163). On preview187 (r162test added in ROUND 162; r143 and r154 updated for the TV message card and `anim`). On preview186 (r154 and r160 were updated in ROUND 161 for `dev` / the build; `r130test` can flake once on its "order deleted" check, on preview185 too — re-run it) (r132tv, r135tv and r158test were updated in ROUND 159 for the new TV layout; r155, r158 and r159 in ROUND 160 so they find their own What's new entry, not `WHATS_NEW[0]`). r129, r138, r139 and r155 were updated in ROUND 156 for the new plan rules (changeover minutes, crew A, current build). r129, r141plan, r156 and r157 were updated in ROUND 158, because packing now waits for filling. `r158test` ignores one `not-found` page error from a purchase in the fake DB; preview182 gives the same error. Run them with a daytime TZ: after 7 PM the admin's 20 s loop approves the next day by itself and pins its rows, which changes long tests. A test that saves settings must also save its seeded settings to the fake DB (`saveMachineSettings(...)`), or the listener brings back the old ones (see r157test). `r131test` and `r132tvlist` print `ok` lines, not a RESULT line.
- `e2e.js` needs `FILE ROLE phone|desk OUT.json`.
- `r141notify` has one timing-sensitive check that can flake once. Re-run it before you worry.
- The tests that use the TV set `localStorage oms:planSet` (shift times). The night screen depends on the real clock.
  - **After the shift (evening / night) the TV tests fail** (r131, r132tvlist, r133, r134tv, r135tv, r141tv, r141notify) because the TV shows the night screen. Run them with a daytime clock: pick a zone where it is mid-shift NOW (check with `date`). `Asia/Kolkata` works in the Indian daytime; `Etc/GMT+9` works when it is night in India. With that, all of them passed on preview179.
- In a Claude Code cloud session Playwright + Chromium are already installed: skip `npm i` and `npx playwright install`, just run `node <test>.js ../../index.html`.

## 6. Open ideas the owner was offered (not done)
- **Tally bills: OMS side + billPull built in ROUND 168 (preview193).** Left: the owner runs `BILL-DEPLOY.bat`, turns "Tally bills" on (More → Verify), and the office software is built from `office-software-prompt.md` (its contract is below). The notes below are the original plan.
- **(Plan, agreed 18/12/2026) OMS → office (PDF) software → Tally bills.** The owner's office software (on his PC, the one that sends documents to OMS through Cloud Function `verifySync` with a sync key) will make the Tally XML itself (2 companies: Challan / estimate, and GST bill; discount rules and SKU matching are done in that software). OMS only sends party + items.
  - **Send:** (1) by hand: a "Send for bill" button on an order from the moment it is accepted (processing / ready / packed / processed; not pending / hold / rejected); (2) automatically when the order is marked Ready to dispatch (`markOrderPacked` → `saveOrderStageFields`, same write), unless it was already sent and has not changed (keep a signature of party + items; a changed order goes again with a higher `rev`).
  - **Storage plan:** fields on the order doc itself (no new collection, 0 extra reads): e.g. `billWant:true`, `billSent {at, by, rev, sig}`, `billTook {at, rev}`, `billDone {type, no, at}`. Status chip on the order: sent ✓ → taken by software ✓ → "Billed: GST 123 / Challan 45"; "changed, new version goes" when edited after sending.
  - **New Cloud Function `billPull`** (same sync key check as `verifySync`, region asia-south2): `{action:'list'}` → up to 50 orders with `billWant` (sorted in memory, no composite index), `{action:'ack', ids}` → `billWant:false`, `billTook`; `{action:'billed', id, type:'challan'|'gst', no}` → `billDone`. ORDER payload: id, rev, orderNo, date, dateText, dispatchOn, sentAt, sentBy, party {name, gstin, stateCode (GSTIN first 2), city, address, phone, transport, omsDiscountPct}, items [{sku, name, size, category, qty, caseSize, cases, loose, mrp}], note.
  - **Needed from the owner:** the `oms-verify/functions` file with `verifySync` and `firestore.rules` (packing staff must be allowed to write the new order fields). Preferred: he connects `Desktop\OMS\oms-verify` by Remote Control (Claude Desktop → Settings → Claude Code → Remote Control); then write the function + rules there and a `.bat` that runs `firebase deploy --only functions:billPull,firestore:rules` (he runs it; never deploy or log in for him). Fallback: he sends the files, we hand back the new files + `.bat`.
  - The prompt for the office software (its plan, the `billPull` contract and the ORDER format) was given to the owner on 18/12/2026 as `office-software-prompt.md`; keep the contract above in step with it.
- A "Night screen dekho" button for the admin, so he can preview the TV's night screen.
- Android TV setup help: TV Bro browser, or a kiosk browser that opens OMS on boot. Ask for the TV model. (ROUND 160: the owner's Android TV showed a white screen; the boot guard now shows its browser version. If it is older than Chrome 64, updating Android System WebView / Chrome or using TV Bro is the fix.)
- Order form date format to match the app (`DD/MM/YYYY (Ddd)`). This is in the order repo.
- After ROUND 163 (not offered yet): leave marked in advance could cut future days too; show the attendance note on the TV plan box.
- After ROUND 156 (not offered yet): let the admin pin an item's class (fast / slow) by hand; show the coming bulk batches on the TV.
- After ROUND 167 (not offered yet): a min stock for filled stock too (now ready only); the weekly scorecard sent by itself every Monday; bottle / box / tin stock in the plan (owner: "bd m dekhenge").

## 7. Change log (newest first; add a line for every big change)
- **20/12/2026 — preview198 (ROUND 173): batch numbers by themselves.** Every packing entry gets its product's batch number ("045 / Dec 2026") without typing; Daily Work and its print show it. An order shows each item's batch once it is Ready to dispatch (the month it was made ready), also on the carton scan; the plan's Pack rows show the batch to write; the bill data for the office software carries it per item. The admin's Batch Number window lists products with no number yet. Test `r173test.js` (23). Firebase rules / indexes unchanged (0 extra reads; the batch rides on the packing entry's own write).
- **19/12/2026 — preview197 (ROUND 172): one item on one line a day.** The plan put part of an item on the machine of the day and the rest on the team the same day (two rows of one item). Now an item sits on ONE line a day: the machine of the day when it takes all of that day's due work (its crew is free hands), else the line that takes all of it; an urgent order on its last day may take time from a stock batch on that line; what does not fit moves to the next day. Waiting for the machine's day happens only when the rest can still be done by the deadline. Test `r172test.js` (17). Firebase rules / indexes unchanged (0 extra reads).
- **19/12/2026 — preview196 (ROUND 171): edit after booking + bill value on the card.** A booked order that is edited is unbooked and Daily Work highlights the new / changed / removed items (and a changed party) until it is booked again. The admin's order card shows "Approx. ≈ ₹…" until the bill is made, then the real bill total(s) from the office software. **Firebase changed (owner runs `oms-verify\BILL-TOTAL-DEPLOY.bat` BEFORE this app goes live):** `billPull` `billed` takes `total`; rules: `'bookWas'` on the orders processed-lock list. The office software should send `total` in its `billed` call. Test `r171test.js` (18); emulator tests: rules 10, function 25.
- **19/12/2026 — preview195 (ROUND 170): one-click order booking + faster TV update.** Booking an order in Daily Work (Book / Book all remaining) no longer needs the item-by-item billing checklist. A TV checks for a new version every 2 min (was 10), so it updates about 2–3 min after a push. Test `r170test.js` (13). Firebase rules / indexes unchanged (0 extra reads).
- **19/12/2026 — order form round133: GST bill number on order tracking.** `form.js` (owner's PC) `formTrack` now returns `gstBill` {no, at} from `billDone.gst` (never the challan; 0 extra reads); deployed by the owner with `oms-verify\TRACK-DEPLOY.bat`. The tracking page shows "GST Bill: <no> · date". Staff app unchanged (preview194). Firebase rules / indexes unchanged.
- **19/12/2026 — order form round132:** the tracking page's Share sent the link twice on WhatsApp; fixed in the order repo (`shareTrackLink`). Staff app unchanged (preview194).
- **19/12/2026 — preview194 (ROUND 169): Tally bills, fewer reads.** The auto send at Ready to dispatch now goes in the same write as the packing fields (one order change instead of two; about 1 read less per listening phone per order). If that joint write is refused, the packing is saved alone. Test `r168test.js` (25). Firebase rules / indexes unchanged.
- **19/12/2026 — preview193 (ROUND 168): Tally bills.**
  - An accepted order has "🧾 Send for bill" (admin / order-stage permission): party + items go on the order for the office software. At Ready to dispatch it goes by itself (not again when unchanged; a changed order goes as a new rev).
  - Chip on the order: waiting / taken by the office software / "Billed: GST 123 · Challan 45" / "Changed after sending".
  - Switch card "Tally bills" on Document Verification (off by default).
  - New Cloud Function `billPull` + rules change on the owner's PC (`oms-verify`), deployed by the owner with `BILL-DEPLOY.bat` (backup in `_purani-files`).
  - Test `r168test.js`; emulator tests for the function (20) and the rules (8). **Firebase rules changed** (orders: `billWant`, `billSent`, `billPay` allowed for the order-stage permission and on dispatched orders). Indexes unchanged. 0 extra reads; 1 write per send.
- **19/12/2026 — preview192 (ROUND 167): "Why?" + Min stock + Weekly scorecard.**
  - Every plan row has a "Why?" button: for whom (orders / low stock / batch), why on this day and in this order, line, speed and where it comes from, changeover, slower today, waiting, transport time.
  - Min stock (admin, plan tools): suggested ready-stock levels from 30 days of sales — fast 7 days, normal 4, slow 2 (editable), whole cases; tick and apply.
  - Weekly scorecard (admin, plan tools): on-time dispatch, plan done, made, machine down, late now — against the week before; WhatsApp.
  - Test `r167test.js`. Firebase rules / indexes unchanged (`planMinFast/Normal/Slow` in `attendanceSettings/current`; min stock goes to the stock doc as before; 0 extra reads).
- **19/12/2026 — preview191 (ROUND 166): transport time + "May be late" + real day at accept.**
  - Transport time (default 7 PM, Planning rules): today's dispatch must be packed by then; what is not goes the next working day, and the Pack list says so.
  - "May be late" list with the reason (not dispatched, after transport, oil short, machine down, not enough time) on the plan, the admin home card, the TV strip and Nigrani; one toast a day per order.
  - A new (pending) order shows "If accepted now, dispatch: …" and which accepted orders it would make late; after Accept a toast gives the day.
  - Test `r166test.js`. Firebase rules / indexes unchanged (`planDispatchCut` in `attendanceSettings/current`; 0 extra reads, 0 extra writes).
- **19/12/2026 — preview190 (ROUND 165): work factor + smart changeover.**
  - The plan learns how much of each day's plan really gets done (last 10 good days, needs 5) and uses that share of the shift (60–100%). Planning rules: Auto / Fixed % / Off. Note on the plan card.
  - Changeover: same oil, other size 10 min; other oil (cleaning) 30 min. A line runs urgent work first, then one oil after another; rows say "+30 min oil change".
  - Test `r165test.js`. Firebase rules / indexes unchanged (`planDayLog`, `planEffMode`, `planEffFix`, `planChgSize`, `planChgOil` in `attendanceSettings/current`; 0 extra reads; 1 extra write a day from the admin phone after the shift).
- **19/12/2026 — preview189 (ROUND 164): plan sanity.**
  - An approved day no longer runs past the shift: kept rows fill the hours by urgency (orders first, batches last); the rest moves to the next working day and the approval card lists it.
  - Oil card: "for orders" and Buy only for accepted orders; new (not accepted) orders and low-stock batches shown apart, with "to cover all of it"; litres beside cans.
  - Speeds: an item's own speed needs 2+ days and must be 0.5x–2x of its size's speed (one late entry had made 77 / 37 pc/h). Row speed leaves out changeover ("+15 min changeover").
  - Test `r164test.js`. Firebase rules / indexes unchanged (no new settings or reads).- **18/12/2026 — preview188 (ROUND 163): plan follows attendance.**
  - When someone is absent (half day = half), today's filling / packing time is cut to who is here; rows take longer, the rest moves to the next days, dispatch dates follow.
  - A machine whose operator is absent stops for today (its work goes to the team or the next day).
  - Note on the plan card ("Attendance today — Filling 2.5/4 here → 63% speed …"). Switch in Planning rules (on by default). Only today; not marked yet = no change.
  - Test `r163test.js`. Firebase rules / indexes unchanged (`planStaffAdj`, `planStaffNow` in `attendanceSettings/current`, 0 extra reads; the admin's phone writes `planStaffNow` only when attendance changes).
- **18/12/2026 — preview187 (ROUND 162): TV smoother, message card, header.**
  - The owner's TV moved in jerks. Now a slow / old TV gets light motion (no sliding, step changes, no endless glows). Admin: Users → TV settings → Animations (Auto / Smooth / Light).
  - The big message was full screen and stuttered: now a card near the top, text once, screen behind clear.
  - Time + the two buttons went left on the old TV: now at the top right for everyone.
  - Test `r162test.js`. TV still 60 fps under 6x throttle. Firebase rules / indexes unchanged (`tvPrefs[uid].anim` is in `attendanceSettings/current`).
- **18/12/2026 — preview186 (ROUND 161): factory Android TV + TV logins.**
  - On the old TV browser, preview185 opened but showed one tile, no orders, and words ran together. Fixed with CSS fallbacks (inset, clamp, flex gap, color-mix). Checked in a real Chromium 72.
  - One TV ID can be open on 3 screens at once. Admin changes the number (1–5) in Users → TV settings.
  - A TV login goes straight to the TV (no "Tap to Continue").
  - Test `r161test.js`. Firebase indexes unchanged. Rules: the session doc gets two new fields (`toks`, `fl`). If the owner's `activeSessions` rule limits the fields, it must allow them.
- **18/12/2026 — preview185 (ROUND 160): opens on older Android TV browsers.** The owner's Android TV showed a white screen. The app needed Chrome 80+ (5 uses of `??` / `?.`) and Chrome 73+ (`Object.fromEntries` at start). Now: those rewritten (ES2018, like Firebase), polyfills, and a boot guard message instead of a white screen. Test `r160test.js`. Firebase rules / indexes unchanged.
- **18/12/2026 — preview184 (ROUND 159): TV.**
  - Every item of an order is on its card (no "+N more"). A long order goes compact, then 2 columns, then smaller text. Tomorrow / Later share their column by need.
  - Production plan runs from the top tiles' row down, in two boxes: Filling (pieces) and Packing (cases + pieces), each scrolling on its own, with a shortage strip below.
  - Top tiles: own light colour each, shorter, battery filling bottom to top.
  - Test `r159test.js`. TV still 60 fps under 6x throttle. Firebase rules / indexes unchanged.
- **18/12/2026 — preview183 (ROUND 158): pieces / cases, waiting for filling, raw oil in cans.**
  - Plan: Fill in pieces, Pack in cases + pieces.
  - Packing lists only what is already filled. When a filling entry is made, the plan updates at once. An urgent item shows "⏳ Waiting for filling", with no time. The others are counted in a note under Pack.
  - Raw oil in cans: Olive 35 L, Chameli 20 L, Til 25 L, Neem / Castor / Alsi / Kalonji 50 L, the others empty. The admin edits these in Stock → Raw material → Can sizes. A purchase can be typed in cans. The oil card asks to buy whole cans.
  - Test `r158test.js`. Firebase rules / indexes unchanged.
- **18/12/2026 — preview182 (ROUND 157): plan edit + approval.**
  - Admin can edit a day (pieces, line, take a row off, add an item).
  - The next day's plan must be approved by 7 PM (Planning rules); if not, it goes ahead as it is (auto).
  - After approval the rows stay fixed. New orders fill the time that is left by dispatch date; an urgent one can cut a batch, and the card shows what was cut.
  - Test `r157test.js`. Firebase rules / indexes unchanged.
- **18/12/2026 — preview181 (ROUND 156): smarter production plan.**
  - Low-stock items with no order are filled in one batch: half a day, or a full day for fast sellers; fast sellers first.
  - Classes come from 30 days of pieces AND number of orders (one big order capped).
  - Manual / New / Old Filling are one crew, so one line at a time.
  - Automatic / Pneumatic have their own crew: one machine a day, the whole day, max 2 days a week each.
  - 15 min changeover between items.
  - All of these are editable in Planning rules, which also lists the 30-day sales.
  - Packing starts once its pieces are filled.
  - Test `r156test.js`. Firebase rules / indexes unchanged.
- **18/12/2026 — preview180 (ROUND 155): What's new fixed.** The list stopped at preview155, so builds 156-179 had no notes, and the window only stopped at an exact build match (most builds were not in the list), so it showed 3 old entries. Now: entries for 156-180 (en/hi/ur), each entry shows `Version NNN · DD/MM/YYYY (Ddd)`, the header shows the current version, and after an update every newer entry is shown (`wnNum`, `whatsNewSince` by build number, max 15). Profile > What's new shows the last 15. Test `r155test.js`. Firebase rules / indexes unchanged.
- **17/12/2026 — preview179 live** (commit `c6ff7bb`): the owner's handover build (rounds up to 154). `app-build` meta fixed from preview175 to preview179. Test kit all green (TV tests with a daytime TZ). Firebase rules / indexes unchanged.
- **17/12/2026 — handover files added to the repo:** this `CLAUDE.md`, `tools/oms-test-kit/`, and `_config.yml` (keeps them off the website).
