# Relief Relay

A single-depot training simulator for supply reservations, dispatch and receipt reconciliation. Use only invented sites and operators. This prototype is for exercises, with no authentication, operational safety guarantees or field deployment support.

## Start

[Download the release](https://github.com/likithg2/relief-relay/archive/refs/tags/v0.1.1.zip) and extract. In that directory run **node server.js** using Node 24. Open http://127.0.0.1:4187 on the same computer. No packages required. A SQLite experimental warning is expected. Stop with Ctrl+C. Restart from the same folder to reopen relay.db.

## Five-minute drill

1. Record a depot restock of 10 water cases.
2. Submit an urgent request for 10 cases at Camp 07. Open a second tab and set a different operator alias.
3. Reserve the 10 cases in the first tab. Try to reserve them again in the second. Refresh after the stale revision warning.
4. Dispatch the load. Record a receipt of 7. Verify 3 cases are outstanding and depot availability is zero.
5. Open Activity log and download the snapshot. It is a report, not a restore file. Preserve the stopped database separately for recovery.

## Design and limits

Each transaction validates against the current revision under a SQLite write lock. A retry with the same token and payload returns the current snapshot. Reservations remove availability immediately. Only reserved loads can be released. Short receipts restore demand without guessing the whereabouts of missing stock.

The priority queue suggests an order. A human chooses every allocation. Aliases are self-reported, with no identity verification. The event log replays in memory per request and suits small drills. Keep the server on loopback and do not expose it via a tunnel.

## Checks

Run node --test and node browser-check.js. Set BROWSER_BIN to a Chrome or Edge executable if needed. The browser check uses an isolated temporary copy and in-memory database. See EVIDENCE.md.
