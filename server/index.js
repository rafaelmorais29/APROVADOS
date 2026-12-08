import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.js';
import { battleSocket } from './websocket.js';

const root = fileURLToPath(new URL('../public', import.meta.url));
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };

export async function createApp(env = process.env) {
  const port = Number(env.PORT || 3000);
  const origin = new URL(env.APP_ORIGIN || 'http://localhost:' + port).origin;
  const production = env.APP_MODE === 'production';
  const config = {
    origin, secure: origin.startsWith('https://'), allowedOrigins: new Set([origin]),
    seedDemo: env.SEED_DEMO === 'true' || (!env.SEED_DEMO && !production),
    dataDir: resolve(env.DATA_DIR || '.data'), databaseUrl: env.DATABASE_URL, redisUrl: env.REDIS_URL,
    smtpUrl: env.SMTP_URL, mailFrom: env.MAIL_FROM, env, socket:battleSocket()
  };
  config.seedAuthorial=config.seedDemo||env.SEED_AUTHORIAL==='true';
  if (!production && /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(origin)) {
    config.allowedOrigins.add(origin.replace('localhost', '127.0.0.1'));
    config.allowedOrigins.add(origin.replace('127.0.0.1', 'localhost'));
  }
  if (production && (!config.secure || !config.databaseUrl || !config.redisUrl || !config.smtpUrl || !config.mailFrom || config.seedDemo)) {
    throw new Error('Configure HTTPS, PostgreSQL, Redis, SMTP, remetente e SEED_DEMO=false para produção.');
  }
  if (config.smtpUrl && !config.mailFrom) throw new Error('Configure MAIL_FROM para o SMTP.');
  const api = await createApi(config);
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if (config.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      const url = new URL(req.url, origin);
      if (url.pathname.startsWith('/api/')) return await api.handle(req, res, url);
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const file = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      const extension=extname(file);
      if (!file.startsWith(root+sep)||!mime[extension]) throw new Error('Not found');
      const info=await stat(file);
      if(!info.isFile()) throw new Error('Not found');
      const tag='W/"'+info.size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'"';
      const headers={'Cache-Control':'no-cache',ETag:tag};
      const requested=String(req.headers['if-none-match']??'').split(',').map(item=>item.trim());
      if(requested.includes('*')||requested.includes(tag)) {res.writeHead(304,headers).end();return;}
      res.writeHead(200,{...headers,'Content-Type':mime[extension]+(['.html','.css','.js'].includes(extension)?'; charset=utf-8':'')});
      res.end(req.method === 'HEAD' ? undefined : await readFile(file));
    } catch {
      if (!res.headersSent) res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Página não encontrada.');
    }
  });
  server.on('upgrade',(req,socket) => void config.socket.accept(req,socket,config.allowedOrigins,api.userFor).catch(() => socket.destroy()));
  server.once('close',() => config.socket.close());
  return { server, close: api.close };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, close } = await createApp();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('APROVADOS em ' + (process.env.APP_ORIGIN || 'http://localhost:' + port)));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(close));
}
