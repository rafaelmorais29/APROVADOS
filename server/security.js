import { createHash, randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const scrypt = promisify(derive);
const scryptOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const randomToken = () => randomBytes(32).toString('base64url');
export const digest = token => createHash('sha256').update(token).digest('hex');

export async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64, scryptOptions);
  return salt + ':' + hash.toString('hex');
}

export async function passwordMatches(password, encoded = '') {
  const [salt, key] = encoded.split(':');
  const candidate = await scrypt(password, salt || 'unregistered-user', 64, scryptOptions);
  return Boolean(key) && timingSafeEqual(candidate, Buffer.from(key, 'hex'));
}

export async function createServices(config) {
  let redis;
  let transport;
  if (config.redisUrl) {
    const { createClient } = await import('redis');
    redis = createClient({ url: config.redisUrl, disableOfflineQueue: true });
    redis.on('error', error => console.error('Redis:', error.message));
    await redis.connect();
  }
  if (config.smtpUrl) {
    const { default: nodemailer } = await import('nodemailer');
    transport = nodemailer.createTransport(config.smtpUrl);
  }

  const limits = new Map();
  return {
    async limit(key, maximum, windowMs) {
      if (redis) {
        const count = await redis.eval(`local count = redis.call('INCR', KEYS[1])
          if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
          return count`, { keys: ['aprovados:limit:' + key], arguments: [String(windowMs)] });
        return count <= maximum;
      }
      const now = Date.now();
      for (const [id, entry] of limits) if (entry.expires <= now) limits.delete(id);
      const entry = limits.get(key) ?? { count: 0, expires: now + windowMs };
      limits.set(key, entry);
      return ++entry.count <= maximum;
    },
    async mail(recipient, title, text) {
      if (transport) return transport.sendMail({ from: config.mailFrom, to: recipient, subject: title, text });
      const outbox = join(config.dataDir, 'outbox');
      await mkdir(outbox, { recursive: true, mode: 0o700 });
      await writeFile(join(outbox, Date.now() + '-' + randomToken().slice(0, 10) + '.txt'),
        'Para: ' + recipient + '\nAssunto: ' + title + '\n\n' + text + '\n', { mode: 0o600 });
    },
    async close() {
      if (redis?.isOpen) await redis.close();
      transport?.close();
    }
  };
}
