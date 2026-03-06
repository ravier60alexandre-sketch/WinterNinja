class OrderbookManager {
  constructor() {
    this.books = new Map();
  }

  update(coin, levels) {
    if (!levels || levels.length < 2) return;

    const bids = levels[0] || [];
    const asks = levels[1] || [];

    this.books.set(coin, {
      bids,
      asks,
      updatedAt: Date.now()
    });
  }

  getTopOfBook(coin) {
    const book = this.books.get(coin);
    if (!book) return null;

    if (!book.bids || book.bids.length === 0 || !book.asks || book.asks.length === 0) {
      return null;
    }

    const bestBid = parseFloat(book.bids[0].px);
    const bestAsk = parseFloat(book.asks[0].px);
    const bidSize = parseFloat(book.bids[0].sz);
    const askSize = parseFloat(book.asks[0].sz);

    if (isNaN(bestBid) || isNaN(bestAsk) || isNaN(bidSize) || isNaN(askSize)) {
      return null;
    }

    if (bestBid <= 0 || bestAsk <= 0 || bidSize <= 0 || askSize <= 0) {
      return null;
    }

    return { bestBid, bestAsk, bidSize, askSize };
  }

  hasBook(coin) {
    return this.books.has(coin) && this.books.get(coin).bids.length > 0 && this.books.get(coin).asks.length > 0;
  }

  clear() {
    this.books.clear();
  }
}

module.exports = { OrderbookManager };
