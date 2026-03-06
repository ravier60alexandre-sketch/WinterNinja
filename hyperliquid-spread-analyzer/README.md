# HiP-3 Spread Analyzer

Real-time executable spread analyzer for Hyperliquid HiP-3 (builder-deployed) perpetual assets.

Monitors L2 orderbook data for pairs of HiP-3 assets tracking the same underlying and computes taker arbitrage spreads, rolling statistics, and entry threshold recommendations.

## Prerequisites

- **Node.js 20 or later** — [Download here](https://nodejs.org/)
- A terminal (Command Prompt, Terminal, PowerShell, etc.)

## Quick Start

1. **Open a terminal** and navigate to this folder:
   ```
   cd hyperliquid-spread-analyzer
   ```

2. **Install dependencies:**
   ```
   npm install
   ```

3. **Start the system:**
   ```
   npm start
   ```

4. **Open your browser** to [http://localhost:3000](http://localhost:3000)

That's it! The system will automatically connect to Hyperliquid's WebSocket, collect orderbook data, compute spreads, and display everything on the dashboard.

## Configuration

Edit `config.json` to customize the analyzer.

### Adding or Changing Pairs

Add entries to the `pairs` array. Each pair consists of two HiP-3 assets that track the same underlying:

```json
{
  "pairs": [
    {
      "asset_a": "xyz:SILVER",
      "asset_b": "cash:SILVER",
      "label": "SILVER Arb"
    },
    {
      "asset_a": "xyz:GOLD",
      "asset_b": "cash:GOLD",
      "label": "GOLD Arb"
    }
  ]
}
```

- `asset_a` and `asset_b`: The exact Hyperliquid coin names (format: `dex:ASSET`)
- `label`: A friendly name shown on the dashboard

After editing, restart the system (`Ctrl+C` then `npm start`).

### Fee Settings

```json
{
  "fee_assumptions": {
    "taker_fee_bps_per_leg": 1.5,
    "slippage_buffer_bps": 1.0
  }
}
```

- `taker_fee_bps_per_leg`: The taker fee in basis points for each leg of the trade
- `slippage_buffer_bps`: Additional buffer for slippage
- Total round-trip cost = (fee per leg x 2) + slippage buffer

### Other Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `min_executable_size` | `1.0` | Minimum order size to consider a spread executable |
| `observation_throttle_ms` | `500` | Minimum time between database writes per pair |
| `stats_update_interval_ms` | `5000` | How often rolling statistics are recomputed |
| `dashboard_port` | `3000` | Port for the web dashboard |

## Dashboard Guide

### Key Metrics (top row)
- **Spread Dir 1**: Current spread for "Short A / Long B" direction
- **Spread Dir 2**: Current spread for "Short B / Long A" direction
- **Recommended Entry**: Suggested entry threshold based on historical data
- **Edge Frequency (24h)**: How often the spread exceeds the total fee threshold

Green = spread exceeds fee threshold (potential edge). Red = negative spread.

### Spread Chart
- Shows both spread directions over time
- Blue dashed line = fee threshold
- Use the time range buttons to zoom in/out

### Spread Distribution
- Histogram showing how often each spread level occurs
- Green bars = above fee threshold
- Toggle between directions and time windows

### Rolling Statistics Table
- Statistical summary across different time windows (1m to 24h)
- **Mean/Median**: Average spread levels
- **P10/P90**: 10th and 90th percentile spread levels
- **Edge Freq**: Percentage of time spread exceeds fees
- **Mean Rev**: Autocorrelation score (-1 = mean reverting, 0 = random, +1 = trending)

### Entry Calculator
- Adjust fee and slippage assumptions interactively
- Shows Aggressive (P10 + fees), Standard (P50 + fees), and Conservative (P90) entry levels

## How It Works

1. **Data Collection**: Connects to Hyperliquid's WebSocket API and subscribes to L2 orderbook feeds for all configured assets
2. **Spread Computation**: On every orderbook update, computes the executable taker spread between paired assets in both directions
3. **Storage**: Observations are stored in a local SQLite database (`data/spreads.db`)
4. **Statistics**: Rolling statistics (mean, median, percentiles, edge frequency, mean reversion) are computed every 5 seconds
5. **Dashboard**: Next.js web app serves real-time data via Server-Sent Events and historical data via REST API

### Spread Directions

- **Direction 1 (Short A / Long B)**: Sell asset A at its best bid, buy asset B at its best ask
- **Direction 2 (Short B / Long A)**: Sell asset B at its best bid, buy asset A at its best ask

### Data Retention

- Tick-level data: kept for 48 hours, then downsampled to 1-minute OHLC
- Rolling statistics: kept for 30 days
- Cleanup runs automatically on startup and every hour

## Troubleshooting

**Dashboard shows "Loading configuration..."**
- Make sure the collector is running (check terminal for `[COLLECTOR]` messages)
- Verify `config.json` has valid pairs

**Connection status shows "Disconnected"**
- The system will automatically reconnect with exponential backoff
- Check your internet connection
- Verify the WebSocket URL in config.json

**No data appearing on charts**
- Wait a few seconds for data to accumulate
- Check that the configured asset names match real Hyperliquid HiP-3 assets
- Look at terminal logs for any error messages

**Port 3000 already in use**
- Change `dashboard_port` in `config.json` to another port (e.g., 3001)

## Stopping the System

Press `Ctrl+C` in the terminal. The system will gracefully close WebSocket connections and flush the database.
