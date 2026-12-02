const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const SCHEMA = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
const SEED = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');

/**
 * Opens (and if needed creates) the SQLite database.
 * Pass ':memory:' for tests.
 */
function openDb(file) {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  }
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count === 0) {
    db.exec(SEED);
  }

  // A database created in Lab 05 has a placeholder instead of a password hash
  // for the test user. Give it the demo password (test1234) from seed.sql.
  const demoHash = /'(\$2[aby]\$[^']+)'/.exec(SEED)[1];
  db.prepare("UPDATE users SET password_hash = ? WHERE id = 1 AND password_hash = 'not-set-until-lab-07'").run(demoHash);
  return db;
}

module.exports = { openDb };
