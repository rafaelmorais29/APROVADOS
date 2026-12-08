import { createHash } from 'node:crypto';

const signature = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const update = Buffer.from([0x81,6,99,104,97,110,103,101]);
export function battleSocket() {
  const connections = new Map();
  return {
    async accept(req,socket,allowedOrigins,lookup) {
      socket.on('error',() => socket.destroy());
      const key = req.headers['sec-websocket-key'];
      const token = /(?:^|;\s*)aprovados_session=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
      if (req.url !== '/api/battles/socket' || !allowedOrigins.has(req.headers.origin) ||
          req.headers.upgrade?.toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13' ||
          typeof key !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(key) || !token) {
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        return;
      }
      const user = await lookup(token);
      if (!user || socket.destroyed) { socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); return; }
      const list = connections.get(user.id) ?? new Set();
      if (list.size >= 6) { socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n'); return; }
      const accept = createHash('sha1').update(key + signature).digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
      list.add(socket);
      connections.set(user.id,list);
      socket.setTimeout(120000,() => socket.end(Buffer.from([0x88,0x00])));
      socket.on('data',() => socket.end(Buffer.from([0x88,0x00])));
      socket.once('close',() => {
        list.delete(socket);
        if (!list.size) connections.delete(user.id);
      });
    },
    notify(ids) {
      for (const id of ids) for (const socket of connections.get(id) ?? []) {
        if (!socket.destroyed && socket.writableLength < 1024) socket.write(update);
      }
    },
    close() {
      for (const list of connections.values()) for (const socket of list) socket.destroy();
      connections.clear();
    }
  };
}
