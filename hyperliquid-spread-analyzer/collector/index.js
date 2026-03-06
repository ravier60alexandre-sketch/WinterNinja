const path = require('path');
const fs = require('fs');
const { HyperliquidWebSocket } = require('./websocket');
const { OrderbookManager } = require('./orderbook');
const { SpreadCalculator } = require('./spread-calculator');
const { StatsEngine } = require('./stats-engine');
const database = require('../database');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

const orderbookManager = new OrderbookManager();
const spreadCalculator = new SpreadCalculator(config.min_executable_size);
const statsEngine = new StatsEngine(config);

// Track last write time per pair for throttling
const lastWriteTime = new Map();

// Latest observations for SSE consumers (shared via file for IPC)
const latestObservations = new Map();
const LATEST_FILE = path.join(__dirname, '..', 'data', 'latest.json');

// Connection status
let connectionStatus = 'disconnected';
const STATUS_FILE = path.join(__dirname, '..', 'data', 'status.json');

function writeStatusFile() {
  try {
    fs.writeFileSync(STATUS_FILE, JSON.stringify({ status: connectionStatus, updatedAt: Date.now() }));
  } catch (e) {
    // Non-critical
  }
}

function writeLatestFile() {
  try {
    const data = {};
    for (const [key, value] of latestObservations) {
      data[key] = value;
    }
    fs.writeFileSync(LATEST_FILE, JSON.stringify(data));
  } catch (e) {
    // Non-critical
  }
}

// Build a set of coins we need and a map of coin -> pairs that include it
const coinToPairs = new Map();
for (const pair of config.pairs) {
  for (const coin of [pair.asset_a, pair.asset_b]) {
    if (!coinToPairs.has(coin)) {
      coinToPairs.set(coin, []);
    }
    coinToPairs.get(coin).push(pair);
  }
}

function handleBookUpdate(coin) {
  const pairs = coinToPairs.get(coin);
  if (!pairs) return;

  const now = Date.now();

  for (const pair of pairs) {
    const topA = orderbookManager.getTopOfBook(pair.asset_a);
    const topB = orderbookManager.getTopOfBook(pair.asset_b);

    if (!topA || !topB) continue;

    const result = spreadCalculator.compute(topA, topB);
    if (!result) continue;

    const pairKey = `${pair.asset_a}|${pair.asset_b}`;

    // Throttle writes
    const lastWrite = lastWriteTime.get(pairKey) || 0;
    if (now - lastWrite < config.observation_throttle_ms) {
      // Still update the latest observation for SSE even if we skip DB write
      latestObservations.set(pairKey, {
        timestamp: now,
        pair_a: pair.asset_a,
        pair_b: pair.asset_b,
        label: pair.label,
        ...result
      });
      writeLatestFile();
      continue;
    }

    lastWriteTime.set(pairKey, now);

    const observation = {
      timestamp: now,
      pair_a: pair.asset_a,
      pair_b: pair.asset_b,
      ...result
    };

    try {
      database.insertObservation(observation);
    } catch (e) {
      console.error(`[COLLECTOR] DB write error for ${pair.label}:`, e.message);
    }

    latestObservations.set(pairKey, {
      ...observation,
      label: pair.label
    });
    writeLatestFile();
  }
}

function onMessage(msg) {
  if (msg.channel === 'l2Book' && msg.data) {
    const { coin, levels } = msg.data;
    orderbookManager.update(coin, levels);
    handleBookUpdate(coin);
  }
}

function onStatusChange(status) {
  connectionStatus = status;
  writeStatusFile();
  console.log(`[COLLECTOR] Connection status: ${status}`);
}

// Initialize database
database.getDb();

// Start WebSocket
const ws = new HyperliquidWebSocket(config.websocket_url, onMessage, onStatusChange);
ws.connect();

// Subscribe to all coins
const allCoins = new Set();
for (const pair of config.pairs) {
  allCoins.add(pair.asset_a);
  allCoins.add(pair.asset_b);
}
// Delay subscriptions slightly to ensure connection is established
setTimeout(() => {
  for (const coin of allCoins) {
    ws.subscribe(coin);
  }
}, 1000);

// Start stats engine
statsEngine.start();

// Schedule periodic cleanup (every hour)
const CLEANUP_INTERVAL = 60 * 60 * 1000;
function scheduleCleanup() {
  setTimeout(() => {
    try {
      console.log('[COLLECTOR] Running scheduled cleanup...');
      database.runCleanup(48, 30); // 48h ticks, 30d stats
    } catch (e) {
      console.error('[COLLECTOR] Cleanup error:', e.message);
    }
    scheduleCleanup();
  }, CLEANUP_INTERVAL);
}

// Run initial cleanup
try {
  database.runCleanup(48, 30);
} catch (e) {
  console.error('[COLLECTOR] Initial cleanup error:', e.message);
}
scheduleCleanup();

// Graceful shutdown
function shutdown() {
  console.log('\n[COLLECTOR] Shutting down gracefully...');
  statsEngine.stop();
  ws.close();
  database.closeDb();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log(`[COLLECTOR] Started. Monitoring ${config.pairs.length} pair(s).`);
