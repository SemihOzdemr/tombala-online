// Cloudflare sürümü: dosyalar statik varlık olarak, bütün odalar tek bir Durable Object içinde.
import { DurableObject } from 'cloudflare:workers';
import { connect, disconnect, receive, refill, sweepRooms } from './hub.js';

const SILENT_MS = 100_000; // istemci 20 saniyede bir ping atar

export class Masa extends DurableObject {
  clients = new Set();
  ticker = null;

  fetch() {
    const { 0: client, 1: ws } = new WebSocketPair();
    ws.accept();
    connect(ws);
    this.clients.add(ws);
    const gone = () => {
      if (!this.clients.delete(ws)) return;
      disconnect(ws);
      if (!this.clients.size) { clearInterval(this.ticker); this.ticker = null; }
    };
    ws.addEventListener('message', (e) => { if (typeof e.data === 'string' && e.data.length <= 4096) receive(ws, e.data); });
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
    this.ticker ??= setInterval(() => {
      refill(this.clients);
      sweepRooms();
      for (const c of this.clients) if (Date.now() - c.seenAt > SILENT_MS) c.close(4001, 'silent');
    }, 1000);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/healthz') return new Response(`ok ${env.VERSION?.id ?? ''}`);
    if (pathname !== '/ws') return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket gerekli', { status: 426 });
    // Her yayın kendi masasını açar: bağlı oyuncular yüzünden eski kodla yaşayan nesneye düşülmesin.
    return env.MASA.get(env.MASA.idFromName(`masa-${env.VERSION?.id || 'yerel'}`), { locationHint: 'eeur' }).fetch(request);
  },
};
