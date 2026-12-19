'use strict';
const {DatabaseSync} = require('node:sqlite');
const {replay,requireValid,apply}=require('./core');
function ledger(path=':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS events (
      seq INTEGER PRIMARY KEY, token TEXT UNIQUE, payload TEXT, stamp TEXT DEFAULT CURRENT_TIMESTAMP
    ) STRICT;`);
  const read = db.prepare('SELECT * FROM events ORDER BY seq');
  const existing = db.prepare('SELECT payload FROM events WHERE token=?');
  const write = db.prepare('INSERT INTO events(token,payload) VALUES(?,?)');
  function snapshot() { return replay(read.all()); }
  function commit(e) {
    requireValid(e && typeof e.token==='string' && /^[a-f0-9-]{36}$/.test(e.token));
    db.exec('BEGIN IMMEDIATE');
    try {
      const old = existing.get(e.token);
      const raw = JSON.stringify(e);
      if (old) requireValid(old.payload===raw,'Conflicting retry');
      else {
        const s = snapshot();
        requireValid(s.revision===e.revision,'Board changed. Refresh and review before retrying.');
        apply(s,e,s.revision+1);
        write.run(e.token,raw);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return snapshot();
  }
  return {snapshot,commit,close:()=>db.close()};
}
module.exports = {ledger};
