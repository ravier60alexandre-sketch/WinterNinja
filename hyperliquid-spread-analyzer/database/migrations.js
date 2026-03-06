function runMigrations(db) {
  const versionRow = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='schema_version'"
  ).get();

  if (!versionRow) {
    db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY)');
    db.exec('INSERT INTO schema_version (version) VALUES (1)');
    console.log('[MIGRATIONS] Initialized schema at version 1.');
    return;
  }

  const current = db.prepare('SELECT MAX(version) as v FROM schema_version').get();
  const currentVersion = current ? current.v : 0;

  const migrations = [
    // Version 2: placeholder for future migration
    // {
    //   version: 2,
    //   up: (db) => {
    //     db.exec('ALTER TABLE spread_observations ADD COLUMN some_new_field REAL DEFAULT 0');
    //   }
    // }
  ];

  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      console.log(`[MIGRATIONS] Applying migration v${migration.version}...`);
      db.transaction(() => {
        migration.up(db);
        db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(migration.version);
      })();
      console.log(`[MIGRATIONS] Migration v${migration.version} applied.`);
    }
  }

  if (migrations.length === 0 || migrations.every(m => m.version <= currentVersion)) {
    if (currentVersion === 0) {
      db.prepare('INSERT INTO schema_version (version) VALUES (1)').run();
    }
    console.log('[MIGRATIONS] Database schema is up to date.');
  }
}

module.exports = { runMigrations };
