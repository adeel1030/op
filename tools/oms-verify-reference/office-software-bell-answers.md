# Office Pro bell: answers from OMS (27/12/2026)

Status: `bell.js` checked against the OMS code and run on the Firestore + Realtime Database emulators (37 checks passed).
**Deployed 28/12/2026.** `officeBell` answers (401 without a key) and the database is locked from outside. You can start using it.

## 1. Address
`https://asia-south2-oms-m-a-products-india.cloudfunctions.net/officeBell` (as you wrote). POST `{ "action": "where" }`, `Authorization: Bearer <sync key>`.

## 2. What was changed in `bell.js` (the contract is the same)
1. "No bell yet" is remembered for 15 seconds, not 5 minutes. Before, rings in the first minutes after the setup were lost.
2. The id is chosen in a transaction. Before, two `where` calls at the same moment got two addresses and one of them never rang.
3. `where` makes the record again when it is missing.
4. When the Realtime Database does not answer, the function gives up after 10 seconds instead of hanging.

## 3. What Office Pro must do
- **Keep a safety check.** A ring can be lost (a Google fault, or for up to 5 minutes after a new sync key). So also ask `billPull`, `workPull` and `officeMirror`:
  - once at every start and after every reconnect,
  - every 30 minutes while connected,
  - every few minutes, as today, while not connected.
- **Wait 3 seconds after a ring, then fetch once.** One order can ring `orders` and `copy` together, and a big change in OMS can ring `copy` many times. `officeMirror` allows 20 calls a minute.
- Fetch when the number is **different** from the last one, not only when it is larger.
- After a new sync key: ask `where` again, the old address stops working (`null`). If the address gives `null`, ask `where` again.
- At most 10 `where` calls a minute. Do not log or show the address.
- Office Pro needs the network to allow `*.firebasedatabase.app` (port 443).
