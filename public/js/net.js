// WebSocket istemcisi: kopunca kendiliğinden bağlanır, aynı koltuğa geri oturur.
export class Net {
  constructor({ onMessage, onStatus }) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.ws = null;
    this.joinMsg = null; // bağlanınca gönderilecek join
    this.tries = 0;
    this.timer = 0;
    setInterval(() => this.send({ t: 'ping' }), 20000);
    const wake = () => {
      if (!this.joinMsg || document.hidden) return;
      if (!this.ws || this.ws.readyState > 1) return this.open();
      if (this.ws.readyState === 1) this.probe();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('pageshow', wake);
  }

  // Telefon uyuyup uyanınca soket "açık" görünüp ölü olabilir: pong gelmezse yenile.
  probe() {
    clearTimeout(this.probeTimer);
    this.probeTimer = setTimeout(() => this.open(), 3500);
    this.send({ t: 'ping' });
  }

  join(msg) {
    this.joinMsg = msg;
    this.tries = 0;
    this.open();
  }

  open() {
    clearTimeout(this.timer);
    clearTimeout(this.probeTimer);
    const old = this.ws;
    this.ws = null;
    if (old) { try { old.close(); } catch { /* zaten kapalı */ } }
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      ws.send(JSON.stringify({ t: 'join', ...this.joinMsg }));
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      clearTimeout(this.probeTimer);
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'welcome') { this.tries = 0; this.onStatus(true); }
      if (m.t !== 'pong') this.onMessage(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.joinMsg) return;
      this.onStatus(false);
      const wait = Math.min(3000, 300 * 2 ** this.tries++);
      this.timer = setTimeout(() => this.open(), wait);
    };
  }

  send(o) {
    if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; }
    return false;
  }

  leave() {
    this.send({ t: 'leave' });
    this.stop();
  }

  stop() {
    this.joinMsg = null;
    clearTimeout(this.timer);
    clearTimeout(this.probeTimer);
    const ws = this.ws;
    this.ws = null;
    if (ws) setTimeout(() => ws.close(), 60);
  }
}
