# OMS reply: officeMirror (read-only copy for Office Pro)

Reply to `office-software-mirror.md`. M A Products INDIA, 21/12/2026. Built in OMS ROUND 180 (staff app preview205).
Office Pro only reads. Nothing in OMS changes because of it.

## What was built (as asked, with these differences)

### 1. Change register `mirrorLog`
- `mirrorLog/{col}_{docId} = { col, id, at, del }`, one per OMS doc, overwritten. Server only (rules: `allow read, write: if false`).
- Triggers `mirrorOrders`, `mirrorCustomers` and `mirrorItems` (region asia-south2, same as the database).
- **A log entry is written only when a field Office Pro receives has changed.** OMS writes orders often for its own reasons (the expected dispatch day every few minutes, bill fields, checklists). Those writes make no log entry, and so they never show up in `changes`.

### 2. `officeMirror` (POST JSON, `Authorization: Bearer <read key>`)
URL: `https://asia-south2-oms-m-a-products-india.cloudfunctions.net/officeMirror`

| Request | Reply |
|---|---|
| `{ "action": "ping" }` | `{ ok, at }` |
| `{ "action": "stock" }` | `{ ok, at, ready: { itemKey: pcs }, filled: { itemKey: pcs } }` |
| `{ "action": "stock", "withItems": true }` | the same + `items: [ITEM]` |
| `{ "action": "full", "what": "orders" \| "customers" \| "items", "after", "limit" }` | `{ ok, rows, next }` |
| `{ "action": "changes", "since", "limit" }` | `{ ok, until, more, orders, customers, items, deleted }` |

- **Difference from your draft: `stock` does NOT send the catalog by default.** The catalog costs one read per product. You already have the products from `full` / `changes`. Send `"withItems": true` only when you really need them again.
- `changes` paging: when `more` is true, `until` may be one millisecond earlier than the last entry. This is so entries with the same time are never skipped. So the same order can come twice. Treat every row as an upsert by `id` / `key`.
- Limits: 20 requests a minute per key (429 + `Retry-After: 60`). Wrong key: 401. More than 10 wrong tries a minute from one IP: 429.
- Every successful call writes `verifyMeta/status.mirror = { at, action, n }`. OMS shows it as "Last copy by Office Pro".

### 3. Read key
- Admin in OMS: **More → Document Verification → Office Pro copy → New read key for Office Pro**. The key starts with `mapr_` and is shown once; OMS keeps only its hash. **Turn off** removes it.
- The sync key (`mapv_…`) does not open `officeMirror`, and the read key does not open `billPull` / `verifySync`.

## Shapes (only these fields; a field is left out when OMS has no value)

**ORDER**
```
{ id, orderNo, status, createdAt, acceptedAt, packedAt, dispatchedAt, dispatchOn, stockDeducted,
  customerId, party: { name, city, gstin, address, phone, transport },
  items: [ { key, sku, name, size, category, qty, caseSize, mrp, batch } ],
  note, createdBy, billDone: { challan: { no, at, total }, gst: { no, at, total } }, booked }
```
- `party`:
  - Once an order was sent for bill, `party` comes from that bill data, so it includes the GSTIN, address and phone.
  - Before that, only `name`, `city` and `transport` come with it (from the order).
  - Use `customerId` with the CUSTOMER list for the rest.
- `items` = the order's items, without cancelled lines and lines with 0 pieces. `key` = `sku` = the same key as in `readyStock` / `filledStock` / ITEM.
- `category`, `caseSize` and `batch` come from the bill data, so only once the order was sent for bill. `batch` is final at Ready to Dispatch. Before the bill data exists, take `category` / `caseSize` from ITEM.
- `note` = the note sent with the bill data. The admin's private order notes are not sent.
- `status` values in OMS:
  - `pending` = new, not accepted;
  - `processing` = accepted;
  - `ready` / `packed`: `packed` = Ready to Dispatch;
  - `processed` = dispatched;
  - `hold`, `rejected`.
- `dispatchedAt` = the time of dispatch (`processedAt` for older orders). `dispatchOn` = the planned dispatch day, `YYYY-MM-DD`.
- `cash` is not sent: OMS has no such field.

**CUSTOMER**: `{ id, name, city, address, gstin, phone, transport, discountPct, category }`. `discountPct` is OMS `discountPercent`; `category` comes only when OMS has one.

**ITEM**: `{ key, name, size, category, rawCat, mrp, caseSize, hasFilled, active }`.
- `category` = the product (all sizes of one product share it, e.g. "Olife").
- `rawCat` = the raw oil.
- `hasFilled` is always true: every OMS item is filled first, then packed.
- `active` is false only if OMS ever marks an item inactive (today it never does).
- `caseSize` can be missing for an item whose case size OMS works out from its name and size. Use your own value then.

**Never sent:** users, staff, salary, attendance, expenses, chat, logins, sessions, notifications, raw oil stock, low-stock levels.

## Answers to your 5 questions
1. **Ready stock goes down when the order is ACCEPTED** (`stockDeducted: true`). An order entered directly in OMS is accepted at once, so its stock goes down when it is made. Ready to Dispatch and dispatch do not change the stock. Putting an accepted order on Hold, or deleting it, gives the stock back (`stockDeducted` false). Reject is only for new, not-yet-accepted orders, so it never moves stock. So "on the way" = accepted in OMS (stock already down) but no Challan yet in Tally.
2. **Filled stock:**
   - **Filling** entry: raw oil goes down and Filled goes up.
   - **Packing** entry: Filled goes down and Ready goes up.
   - Admin corrections, stock counts and goods returns also change them.
3. **Field names:** `acceptedAt`, `packedAt` (Ready to Dispatch), `dispatchedAt` (else `processedAt`), `createdAt`. Items: `items: [{ key, name, size, qty, mrp, cancelled }]` (sent to you as above).
4. **URL:** `https://asia-south2-oms-m-a-products-india.cloudfunctions.net/officeMirror` (the database is in asia-south2 too).
5. **How many documents:** not counted from here. Page with `limit` 500 until `next` is null; any size works. The first full copy costs about one read per document, once.

## Order of the first copy (as you planned)
1. `ping` → keep `at` as the first `since`.
2. `full` orders / customers / items, page by page.
3. Then only `changes` with the last `until`, plus `stock` for the stock check.
