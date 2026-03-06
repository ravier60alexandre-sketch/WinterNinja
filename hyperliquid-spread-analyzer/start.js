const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = __dirname;
const CONFIG_PATH = path.join(ROOT, 'config.json');

function validateConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error('[STARTUP] config.json not found. Please create it from the template.');
    process.exit(1);
  }

  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

  if (!Array.isArray(config.pairs) || config.pairs.length === 0) {
    console.error('[STARTUP] config.json must have at least one pair defined.');
    process.exit(1);
  }

  for (const pair of config.pairs) {
    if (!pair.asset_a || typeof pair.asset_a !== 'string') {
      console.error(`[STARTUP] Invalid asset_a in pair: ${JSON.stringify(pair)}`);
      process.exit(1);
    }
    if (!pair.asset_b || typeof pair.asset_b !== 'string') {
      console.error(`[STARTUP] Invalid asset_b in pair: ${JSON.stringify(pair)}`);
      process.exit(1);
    }
    if (!pair.label || typeof pair.label !== 'string') {
      console.error(`[STARTUP] Invalid label in pair: ${JSON.stringify(pair)}`);
      process.exit(1);
    }
  }

  const fees = config.fee_assumptions;
  if (!fees || typeof fees.taker_fee_bps_per_leg !== 'number' || fees.taker_fee_bps_per_leg <= 0) {
    console.error('[STARTUP] fee_assumptions.taker_fee_bps_per_leg must be a positive number.');
    process.exit(1);
  }
  if (typeof fees.slippage_buffer_bps !== 'number' || fees.slippage_buffer_bps < 0) {
    console.error('[STARTUP] fee_assumptions.slippage_buffer_bps must be a non-negative number.');
    process.exit(1);
  }

  console.log(`[STARTUP] Config validated. ${config.pairs.length} pair(s) configured.`);
  return config;
}

function ensureDataDir() {
  const dataDir = path.join(ROOT, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
    console.log('[STARTUP] Created data/ directory.');
  }
}

function initDatabase() {
  const Database = require('better-sqlite3');
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  const dbPath = path.resolve(ROOT, config.database_path);
  const db = new Database(dbPath);

  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('cache_size = -64000');

  const schemaPath = path.join(ROOT, 'database', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);

  const { runMigrations } = require('./database/migrations');
  runMigrations(db);

  console.log('[STARTUP] Database initialized.');
  db.close();
}

function startProcesses(config) {
  const collectorProc = spawn('node', [path.join(ROOT, 'collector', 'index.js')], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production' }
  });

  const nextProc = spawn('npx', ['next', 'dev', path.join(ROOT, 'dashboard'), '--port', String(config.dashboard_port)], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'development' }
  });

  function shutdown() {
    console.log('\n[STARTUP] Shutting down...');
    collectorProc.kill('SIGTERM');
    nextProc.kill('SIGTERM');
    setTimeout(() => process.exit(0), 3000);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  collectorProc.on('exit', (code) => {
    console.log(`[STARTUP] Collector exited with code ${code}`);
    if (code !== 0 && code !== null) {
      console.log('[STARTUP] Restarting collector in 5 seconds...');
      setTimeout(() => startProcesses(config), 5000);
    }
  });

  nextProc.on('exit', (code) => {
    console.log(`[STARTUP] Dashboard exited with code ${code}`);
  });

  console.log(`\n[STARTUP] System running!`);
  console.log(`[STARTUP] Dashboard: http://localhost:${config.dashboard_port}`);
  console.log(`[STARTUP] Press Ctrl+C to stop.\n`);
}

(function main() {
  console.log('=== HiP-3 Spread Analyzer ===\n');

  const config = validateConfig();
  ensureDataDir();
  initDatabase();
  startProcesses(config);
})();
