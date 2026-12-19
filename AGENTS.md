# Relief Relay contributor guide

Two dispatchers can promise the same supplies to different shelters. A dispatch also needs a verifiable handoff before counting as delivered.

## Implementation plan

Build a local training console using synthetic sites. Persist stock and requests in SQLite. Allocate by urgency then age. Make reservations atomic, validate transitions and record partial receipts, shortages and cancellations. Test HTTP replay and inventory invariants.

Keep fixtures synthetic. Record behavior changes with a regression test. Keep data and credentials outside Git. Run the documented checks before release. Keep one concern per commit.
