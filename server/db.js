import { DatabaseSync } from 'node:sqlite';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function openDb({ dataDir, databaseUrl }) {
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  let driver;
  if (databaseUrl) {
    const { Pool } = await import('pg');
    driver = new Pool({ connectionString: databaseUrl });
  } else {
    driver = new DatabaseSync(join(dataDir, 'aprovados.sqlite'));
    driver.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  }

  let pending = Promise.resolve();
  function serialize(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  function queries(connection) {
    return {
      async all(sql, ...args) {
        if (!databaseUrl) return connection.prepare(sql).all(...args);
        let index = 0;
        return (await connection.query(sql.replaceAll('?', () => '$' + ++index), args)).rows;
      },
      async one(sql, ...args) {
        return (await this.all(sql, ...args))[0];
      },
      async run(sql, ...args) {
        if (!databaseUrl) return connection.prepare(sql).run(...args).changes;
        let index = 0;
        return (await connection.query(sql.replaceAll('?', () => '$' + ++index), args)).rowCount;
      },
      async exec(sql) {
        return databaseUrl ? connection.query(sql) : connection.exec(sql);
      }
    };
  }

  const direct = queries(driver);
  const db = {
    all: (...args) => databaseUrl ? direct.all(...args) : serialize(() => direct.all(...args)),
    one: (...args) => databaseUrl ? direct.one(...args) : serialize(() => direct.one(...args)),
    run: (...args) => databaseUrl ? direct.run(...args) : serialize(() => direct.run(...args)),
    close: () => databaseUrl ? driver.end() : serialize(() => driver.close()),
    async transaction(work) {
      const perform = async () => {
        const connection = databaseUrl ? await driver.connect() : driver;
        const tx = queries(connection);
        try {
          await tx.exec(databaseUrl ? 'BEGIN' : 'BEGIN IMMEDIATE');
          const result = await work(tx);
          await tx.exec('COMMIT');
          return result;
        } catch (error) {
          await tx.exec('ROLLBACK');
          throw error;
        } finally {
          if (databaseUrl) connection.release();
        }
      };
      return databaseUrl ? perform() : serialize(perform);
    }
  };

  const directory = new URL('./migrations/', import.meta.url);
  const migrations = (await readdir(directory)).filter(name => name.endsWith('.sql')).sort();
  await db.transaction(async tx => {
    if (databaseUrl) await tx.exec('SELECT pg_advisory_xact_lock(45373)');
    await tx.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');
    for (const name of migrations) {
      if (await tx.one('SELECT name FROM migrations WHERE name = ?', name)) continue;
      await tx.exec(await readFile(new URL(name, directory), 'utf8'));
      await tx.run('INSERT INTO migrations (name) VALUES (?)', name);
    }
  });
  return db;
}
