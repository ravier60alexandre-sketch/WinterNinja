const WebSocket = require('ws');

class HyperliquidWebSocket {
  constructor(url, onMessage, onStatusChange) {
    this.url = url;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.ws = null;
    this.subscriptions = [];
    this.reconnectAttempt = 0;
    this.maxReconnectDelay = 30000;
    this.pingInterval = null;
    this.isClosing = false;
  }

  connect() {
    if (this.isClosing) return;

    console.log(`[WS] Connecting to ${this.url}...`);
    this.ws = new WebSocket(this.url);

    this.ws.on('open', () => {
      console.log('[WS] Connected.');
      this.reconnectAttempt = 0;
      this.onStatusChange('connected');
      this.resubscribe();
      this.startHeartbeat();
    });

    this.ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        this.onMessage(msg);
      } catch (e) {
        console.error('[WS] Failed to parse message:', e.message);
      }
    });

    this.ws.on('close', (code, reason) => {
      console.log(`[WS] Disconnected (code=${code}, reason=${reason || 'none'}).`);
      this.stopHeartbeat();
      this.onStatusChange('disconnected');
      if (!this.isClosing) {
        this.scheduleReconnect();
      }
    });

    this.ws.on('error', (err) => {
      console.error('[WS] Error:', err.message);
    });

    this.ws.on('pong', () => {
      // Heartbeat acknowledged
    });
  }

  startHeartbeat() {
    this.stopHeartbeat();
    this.pingInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.ping();
      }
    }, 30000);
  }

  stopHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  scheduleReconnect() {
    this.reconnectAttempt++;
    const delay = Math.min(
      1000 * Math.pow(2, this.reconnectAttempt - 1),
      this.maxReconnectDelay
    );
    console.log(`[WS] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempt})...`);
    setTimeout(() => this.connect(), delay);
  }

  subscribe(coin) {
    const sub = {
      method: 'subscribe',
      subscription: {
        type: 'l2Book',
        coin: coin
      }
    };

    if (!this.subscriptions.find(s => s.subscription.coin === coin)) {
      this.subscriptions.push(sub);
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(sub));
      console.log(`[WS] Subscribed to l2Book for ${coin}`);
    }
  }

  resubscribe() {
    for (const sub of this.subscriptions) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(sub));
        console.log(`[WS] Resubscribed to l2Book for ${sub.subscription.coin}`);
      }
    }
  }

  close() {
    this.isClosing = true;
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close(1000, 'Shutdown');
    }
  }
}

module.exports = { HyperliquidWebSocket };
