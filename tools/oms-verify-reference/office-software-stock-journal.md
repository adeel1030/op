# Office Pro: book OMS Filling / Packing in Tally (Stock Journal)

For: the Office Pro software on the office PC of M A Products INDIA. From: OMS (staff app preview207, ROUND 182), 21/12/2026.
Please build this into Office Pro. It works like the Tally bills feature (`billPull`), with the same sync key.

## 1. What the owner wants (his rules)
1. In OMS → Daily Work the admin presses **Book** on a Filling or Packing entry (or "Book all remaining"). That entry now comes to Office Pro.
2. Office Pro makes a **Stock Journal** voucher in Tally:
   - **Company:** the **Challan company** (the one used for Challans / estimates, not the GST company).
   - **Godown:** **Main Location** for everything (consumption and production).
   - **Voucher type:** Stock Journal.
3. **One voucher per item, per day, per kind.** Kind is Filling or Packing. If the same item was filled 2–3 times on a day, all those entries go into ONE voucher. **Always show which OMS entries were merged** (on the approval screen and in the narration).
4. **The owner approves every voucher in Office Pro before it goes to Tally.** Nothing goes to Tally by itself.
5. **The recipe (what is used up) is learned from Tally.** Read the old Stock Journals of the Challan company: for each finished item, which raw items and how much per unit were used. Show the learned recipe per item to the owner and let him correct and approve it. Keep the approved recipe in Office Pro. When an item has no approved recipe yet, do not make its voucher: show "recipe needed" and ask the owner. (He may also tell you item by item, or send screenshots.)
6. **Units come from Tally.** Use every stock item's own unit as it is in Tally. When OMS gives oil in litres and Tally keeps that oil in kg (or the other way round), use **1 kg = 1 L**. **Never create or change any Tally master** (no new items, units, godowns, ledgers). Only voucher entries.
7. When something cannot be done (an item missing in Tally, no recipe, a unit that does not fit), tell OMS with `note` (section 4) so the admin sees it on the entry, and show it in Office Pro.

## 2. Connection
- URL: `https://asia-south2-oms-m-a-products-india.cloudfunctions.net/workPull`
- `POST`, JSON body, header `Authorization: Bearer <sync key>`. This is the **same sync key** as `verifySync` / `billPull` (Office Pro already has it).
- Limits: 60 calls a minute. Wrong key: 401 (after 10 wrong tries a minute from one IP: 429). 429 has `Retry-After: 60`.
- Suggested polling: every 2–5 minutes while Office Pro is open (each `list` costs OMS a little; please do not poll faster than once a minute).

## 3. Actions

| Request | Reply |
|---|---|
| `{ "action":"list" }` | `{ ok, entries:[ENTRY], more }` up to 200 entries waiting, oldest first. `more` = there are more; call again after `ack`. |
| `{ "action":"ack", "ids":[...], "revs":{ id: rev } }` | `{ ok, n, skipped:[ids] }` "I have taken these" (they leave `list`). |
| `{ "action":"booked", "ids":[...], "no":"SJ-45", "revs":{ id: rev } }` | `{ ok, n, skipped }` the voucher is in Tally. `ids` = ALL entries in that voucher. |
| `{ "action":"undone", "ids":[...], "revs":{ id: rev } }` | `{ ok, n, skipped }` an undo was done in Tally; the entries are normal again in OMS. |
| `{ "action":"note", "ids":[...], "text":"Item missing in Tally: Olife 1L" }` | `{ ok, n, skipped }` a problem the admin should see. `"text":""` clears it. |

- `ids`: at most 100 per call (413 above that), no empty list (400).
- `revs` is optional but **please always send it** (the `rev` you got in `list`). If the entry changed in OMS since you read it (a newer rev), it is skipped and comes again in `list`.
- `skipped` = ids that were not changed (deleted, taken back by the admin, a newer rev, not in the right step). Never treat `skipped` as done; read `list` again.
- `booked` works only for entries you have `ack`ed and whose `op` is `book`. `undone` works only for `op` `undo`.

## 4. ENTRY (what `list` gives)
```
{
  id: "k3j9…",            // OMS entry id (keep it: all later calls use it)
  rev: 1766312345,         // version; a bigger number = newer. Send it back in revs.
  op: "book" | "undo",    // book = put it in Tally; undo = take it back out of Tally
  kind: "filling" | "packing",
  key: "Olife__1L",        // OMS product key (stable)
  item: "Olife 1L",        // OMS product name + size
  qty: 120,                // pieces (whole number)
  day: "2026-12-21",       // the day of the work (India time) -> the voucher date
  dateText: "21/12/2026 (Mon)", at: 1766300000000, time: "09:00 AM",
  by: "Imran Shaikh",      // who did the work
  sentAt: 1766312345000, sentBy: "Adeel Khan",  // who pressed Book
  how: "New Filling",      // filling only: machine / method (e.g. "Manual", "New Filling", "Pneumatic")
  note: "",
  oil:   { cat: "Olive Oil", litres: 121.5, stdLitres: 120, mlPerPiece: 1000 },   // filling only
  batch: "045 / Dec 2026",                                                          // packing only ('' = none)
  tally: { no: "SJ-45", at: 1766313000000, n: 3 }                                   // only when it is already in a voucher
}
```
- **Filling** = oil (raw material) → filled, unpacked bottles. `oil.litres` = the oil really used (with wastage); `oil.stdLitres` = the standard for these pieces. Use `oil.litres` for the oil line. Other raw items (bottles, caps, labels) come from the approved recipe × `qty`.
- **Packing** = filled bottles → packed (ready) stock in cases. `qty` is in pieces. Use the recipe (boxes, tape, etc.) × `qty`. When the item's Tally stock item uses batches, put `batch` as its batch.
- The Tally item names will not be exactly the OMS names. Match by name + size the first time, let the owner confirm, and keep the match (OMS `key` → Tally item) in Office Pro.

## 5. The flow
1. `list` → you get waiting entries.
2. `ack` them at once (with `revs`). From now on the admin cannot take them back in OMS without an undo; OMS shows "In Office Pro — approval pending".
3. Group: same `kind` + `key` + `day` (and `op` book) → one draft voucher. Show the owner: date, item, quantity in Tally units, consumption lines (recipe), production line, and the list of OMS entries merged ("3 entries: 09:00 AM 120 pc, 11:30 AM 60 pc, 03:10 PM 40 pc").
4. Owner approves → post the Stock Journal to Tally → `booked` with ALL ids of that voucher + the voucher number. OMS shows "Tally voucher SJ-45 (3 entries together)" and the entry counts as booked.
5. Owner rejects → keep the draft in Office Pro (he may fix the recipe), or send `note` so the admin sees why.
6. Narration (suggested): `OMS Filling 21/12/2026 (Mon) · Olife 1L · 3 entries: 09:00 AM 120 pc (Imran Shaikh), …`.

### A late entry for a day that already has a voucher
Another Olife 1L filling entry for 21/12 comes after SJ-45 was posted: make an **alter draft** of SJ-45 (the voucher grows), the owner approves, alter it in Tally, then `booked` with ALL ids now in SJ-45 (the old ones and the new one) and the same `no`, so every entry shows the right count. (Or, if the owner prefers, a second voucher; ask him once and keep his choice.)

### Undo (`op: "undo"`)
The admin pressed Undo in OMS on an entry that is in Office Pro or already in Tally.
- Not yet in Tally (still a draft): remove it from the draft → `ack` + `undone`.
- Already in Tally: make an **alter draft** (remove this entry's quantity from the voucher; if it was the only entry, a cancel / delete draft). The owner approves → change Tally → `ack` + `undone` with that id. If the voucher still has other entries, they stay booked; send `booked` again with those remaining ids and the same `no`, so their count is right.
- After `undone` the entry is normal again in OMS; the admin may fix it and Book it again (it then comes back as a new `book` with a bigger `rev`).
- An undo can arrive for an entry whose `booked` call you have not made yet; then do not post it at all.

### Things that change in OMS
- **Take back:** the admin can take an entry back only before you `ack` it. After that only Undo (above) is possible, so after `ack` nothing changes under you.
- An entry cannot be edited or deleted in OMS while it is with Office Pro (also blocked in the database rules).

## 6. What OMS shows (so the owner sees the same)
- Daily Work chips: "Sent to Office Pro" → "In Office Pro — approval pending" → "Tally voucher SJ-45 (n entries together)"; "Undo sent to Office Pro" / "Undo in Office Pro — approval pending"; your `note` text in red.
- More → Document Verification → "Tally: Filling / Packing": the switch, entries waiting, and your last `list` ("Last fetch by Office Pro").

## 7. Please test with
- 2 filling entries of one item on one day → one voucher, both ids in `booked`.
- A packing entry with a batch.
- An undo of a posted voucher with 2 entries (alter draft) and with 1 entry (cancel).
- An item missing in Tally → `note`, nothing posted.
- `revs` with an old rev → the id comes back in `skipped`.
