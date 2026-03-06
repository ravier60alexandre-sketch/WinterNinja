class SpreadCalculator {
  constructor(minExecutableSize) {
    this.minExecutableSize = minExecutableSize;
  }

  compute(topA, topB) {
    if (!topA || !topB) return null;

    // Direction 1: Short A / Long B
    const spread1Raw = topA.bestBid - topB.bestAsk;
    const spread1Bps = (spread1Raw / topB.bestAsk) * 10000;
    const execSize1 = Math.min(topA.bidSize, topB.askSize);

    // Direction 2: Short B / Long A
    const spread2Raw = topB.bestBid - topA.bestAsk;
    const spread2Bps = (spread2Raw / topA.bestAsk) * 10000;
    const execSize2 = Math.min(topB.bidSize, topA.askSize);

    // Validate no NaN or Infinity
    const values = [spread1Raw, spread1Bps, execSize1, spread2Raw, spread2Bps, execSize2];
    for (const v of values) {
      if (!isFinite(v)) return null;
    }

    // Apply liquidity filter
    const hasDir1 = execSize1 >= this.minExecutableSize;
    const hasDir2 = execSize2 >= this.minExecutableSize;

    if (!hasDir1 && !hasDir2) return null;

    return {
      spread_1_raw: spread1Raw,
      spread_1_bps: spread1Bps,
      exec_size_1: execSize1,
      spread_2_raw: spread2Raw,
      spread_2_bps: spread2Bps,
      exec_size_2: execSize2,
      bid_a: topA.bestBid,
      ask_a: topA.bestAsk,
      bid_size_a: topA.bidSize,
      ask_size_a: topA.askSize,
      bid_b: topB.bestBid,
      ask_b: topB.bestAsk,
      bid_size_b: topB.bidSize,
      ask_size_b: topB.askSize
    };
  }
}

module.exports = { SpreadCalculator };
