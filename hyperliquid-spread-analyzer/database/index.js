const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let db = null;
let statements = {};

function getDb() {
  if (db) return db;

  const configPath = path.join(__dirname, '..', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  const dbPath = path.resolve(path.join(__dirname, '..'), config.database_path);

  const dataDir = path.dirname(dbPath);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('cache_size = -64000');

  const schemaPath = path.join(__dirname, 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    db.exec(fs.readFileSync(schemaPath, 'utf-8'));
  }

  prepareStatements();
  return db;
}

function prepareStatements() {
  statements.insertObservation = db.prepare(`
    INSERT INTO spread_observations (
      timestamp, pair_a, pair_b,
      spread_1_raw, spread_1_bps, exec_size_1,
      spread_2_raw, spread_2_bps, exec_size_2,
      bid_a, ask_a, bid_size_a, ask_size_a,
      bid_b, ask_b, bid_size_b, ask_size_b
    ) VALUES (
      @timestamp, @pair_a, @pair_b,
      @spread_1_raw, @spread_1_bps, @exec_size_1,
      @spread_2_raw, @spread_2_bps, @exec_size_2,
      @bid_a, @ask_a, @bid_size_a, @ask_size_a,
      @bid_b, @ask_b, @bid_size_b, @ask_size_b
    )
  `);

  statements.getRecentObservations = db.prepare(`
    SELECT * FROM spread_observations
    WHERE pair_a = ? AND pair_b = ? AND timestamp >= ?
    ORDER BY timestamp ASC
  `);

  statements.getObservationsWithLimit = db.prepare(`
    SELECT * FROM spread_observations
    WHERE pair_a = ? AND pair_b = ? AND timestamp >= ?
    ORDER BY timestamp DESC
    LIMIT ?
  `);

  statements.getLatestObservation = db.prepare(`
    SELECT * FROM spread_observations
    WHERE pair_a = ? AND pair_b = ?
    ORDER BY timestamp DESC
    LIMIT 1
  `);

  statements.getSpreadValues = db.prepare(`
    SELECT spread_1_bps, spread_2_bps, exec_size_1, exec_size_2, timestamp
    FROM spread_observations
    WHERE pair_a = ? AND pair_b = ? AND timestamp >= ?
    ORDER BY timestamp ASC
  `);

  statements.insertRollingStats = db.prepare(`
    INSERT INTO rolling_stats (
      timestamp, pair_a, pair_b, window, direction,
      count, mean_spread_bps, median_spread_bps,
      p10_spread_bps, p90_spread_bps, stddev_spread_bps,
      max_spread_bps, min_spread_bps,
      edge_frequency, mean_reversion_score
    ) VALUES (
      @timestamp, @pair_a, @pair_b, @window, @direction,
      @count, @mean_spread_bps, @median_spread_bps,
      @p10_spread_bps, @p90_spread_bps, @stddev_spread_bps,
      @max_spread_bps, @min_spread_bps,
      @edge_frequency, @mean_reversion_score
    )
  `);

  statements.getLatestStats = db.prepare(`
    SELECT * FROM rolling_stats
    WHERE pair_a = ? AND pair_b = ?
    AND id IN (
      SELECT MAX(id) FROM rolling_stats
      WHERE pair_a = ? AND pair_b = ?
      GROUP BY window, direction
    )
    ORDER BY window, direction
  `);

  statements.deleteOldObservations = db.prepare(`
    DELETE FROM spread_observations WHERE timestamp < ?
  `);

  statements.deleteOldStats = db.prepare(`
    DELETE FROM rolling_stats WHERE timestamp < ?
  `);

  statements.getObservationsForDownsample = db.prepare(`
    SELECT * FROM spread_observations
    WHERE timestamp >= ? AND timestamp < ?
    AND pair_a = ? AND pair_b = ?
    ORDER BY timestamp ASC
  `);

  statements.insertOhlc = db.prepare(`
    INSERT INTO spread_ohlc (
      timestamp, pair_a, pair_b, direction,
      open_bps, high_bps, low_bps, close_bps, mean_bps, count
    ) VALUES (
      @timestamp, @pair_a, @pair_b, @direction,
      @open_bps, @high_bps, @low_bps, @close_bps, @mean_bps, @count
    )
  `);

  statements.getAllPairs = db.prepare(`
    SELECT DISTINCT pair_a, pair_b FROM spread_observations
  `);
}

function insertObservation(obs) {
  const d = getDb();
  return statements.insertObservation.run(obs);
}

function getRecentObservations(pairA, pairB, sinceTimestamp) {
  getDb();
  return statements.getRecentObservations.all(pairA, pairB, sinceTimestamp);
}

function getObservationsWithLimit(pairA, pairB, sinceTimestamp, limit) {
  getDb();
  return statements.getObservationsWithLimit.all(pairA, pairB, sinceTimestamp, limit);
}

function getLatestObservation(pairA, pairB) {
  getDb();
  return statements.getLatestObservation.get(pairA, pairB);
}

function getSpreadValues(pairA, pairB, sinceTimestamp) {
  getDb();
  return statements.getSpreadValues.all(pairA, pairB, sinceTimestamp);
}

function insertRollingStats(stats) {
  getDb();
  return statements.insertRollingStats.run(stats);
}

function getLatestStats(pairA, pairB) {
  getDb();
  return statements.getLatestStats.all(pairA, pairB, pairA, pairB);
}

function runCleanup(retentionHours, statsRetentionDays) {
  getDb();
  const tickCutoff = Date.now() - (retentionHours * 60 * 60 * 1000);
  const statsCutoff = Date.now() - (statsRetentionDays * 24 * 60 * 60 * 1000);

  const pairs = statements.getAllPairs.all();
  const oneMinute = 60 * 1000;

  for (const { pair_a, pair_b } of pairs) {
    const oldStart = tickCutoff - (24 * 60 * 60 * 1000);
    let bucketStart = oldStart - (oldStart % oneMinute);

    while (bucketStart < tickCutoff) {
      const bucketEnd = bucketStart + oneMinute;
      const rows = statements.getObservationsForDownsample.all(bucketStart, bucketEnd, pair_a, pair_b);

      if (rows.length > 0) {
        for (const direction of [1, 2]) {
          const field = direction === 1 ? 'spread_1_bps' : 'spread_2_bps';
          const values = rows.map(r => r[field]);

          if (values.length > 0) {
            const sum = values.reduce((a, b) => a + b, 0);
            try {
              statements.insertOhlc.run({
                timestamp: bucketStart,
                pair_a,
                pair_b,
                direction,
                open_bps: values[0],
                high_bps: Math.max(...values),
                low_bps: Math.min(...values),
                close_bps: values[values.length - 1],
                mean_bps: sum / values.length,
                count: values.length
              });
            } catch (e) {
              // Ignore duplicate inserts
            }
          }
        }
      }

      bucketStart += oneMinute;
    }
  }

  const deletedObs = statements.deleteOldObservations.run(tickCutoff);
  const deletedStats = statements.deleteOldStats.run(statsCutoff);

  console.log(`[DB CLEANUP] Deleted ${deletedObs.changes} old observations, ${deletedStats.changes} old stats.`);
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
    statements = {};
  }
}

module.exports = {
  getDb,
  insertObservation,
  getRecentObservations,
  getObservationsWithLimit,
  getLatestObservation,
  getSpreadValues,
  insertRollingStats,
  getLatestStats,
  runCleanup,
  closeDb
};
