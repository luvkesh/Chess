'use strict';
// Usage: node src/cli.js create-staff <email> <support|moderator|admin>
//        node src/cli.js verify-audit
//        node src/cli.js backup <dir> [keep=14]
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const store = require('./db');
const admin = require('./admin');
const audit = require('./audit');

process.removeAllListeners('warning'); // node:sqlite prints an experimental warning
const file = process.env.CHACKLATE_DB || path.join(__dirname, '..', 'chacklate.db');
const [cmd, a, b] = process.argv.slice(2);
// A backup only reads, so it never creates the database: the backup sidecar can start before the
// server has made it, and a file it made (as root) would leave the server unable to write.
if (cmd === 'backup' && !fs.existsSync(file)) {
  console.log('No database at ' + file + ' yet; nothing to back up.');
  process.exit(1);
}
const db = cmd === 'backup' ? { raw: new DatabaseSync(file), close() { this.raw.close(); } } : store.open(file);
if (cmd === 'create-staff') {
  const pw = admin.createStaff(db, a, b);
  audit.append(db, 'cli', 'staff.create', a, { role: b });
  console.log('Created ' + b + ' ' + a + '. One-time password: ' + pw);
} else if (cmd === 'verify-audit') {
  console.log(audit.verify(db));
} else if (cmd === 'backup' && a) {
  // VACUUM INTO writes a consistent copy while the server keeps running.
  fs.mkdirSync(a, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
  const out = path.join(a, 'chacklate-' + stamp + '.db');
  db.raw.exec("VACUUM INTO '" + out.replace(/'/g, "''") + "'");
  const keep = Math.max(1, Number(b) || 14);
  const old = fs.readdirSync(a).filter((f) => /^chacklate-\d{8}-\d{6}\.db$/.test(f)).sort().reverse().slice(keep);
  for (const f of old) fs.unlinkSync(path.join(a, f));
  console.log('Backed up to ' + out + (old.length ? '; removed ' + old.length + ' old backup(s)' : ''));
} else {
  console.log('Usage: node src/cli.js create-staff <email> <support|moderator|admin> | verify-audit | backup <dir> [keep]');
  process.exitCode = 1;
}
db.close();
