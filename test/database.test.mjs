import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { createDatabase } from '../src/db/connection.ts';

function databaseFile(context) {
  const directory = mkdtempSync(join(tmpdir(), 'forma-rpg-sqlite-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'forma-rpg.db');
}

function openTestDatabase(file) {
  const db = new DatabaseSync(file, { enableForeignKeyConstraints: false });
  let closed = false;
  return {
    async getFirstAsync(sql, params = []) {
      return db.prepare(sql).get(...params) ?? null;
    },
    async getAllAsync(sql, params = []) {
      return db.prepare(sql).all(...params);
    },
    async runAsync(sql, params = []) {
      return db.prepare(sql).run(...params);
    },
    async execAsync(sql) {
      db.exec(sql);
    },
    async withTransactionAsync(operation) {
      db.exec('BEGIN');
      try {
        await operation();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    async closeAsync() {
      if (!closed) {
        db.close();
        closed = true;
      }
    },
  };
}

async function habitLabels(db) {
  const rows = await db.getAllAsync('SELECT id, label FROM habits ORDER BY id');
  return rows.map(({ id, label }) => [id, label]);
}

test('pierwszy start migruje bazę, drugi zachowuje zmienione dane i oba nawyki', async (context) => {
  const file = databaseFile(context);
  const first = openTestDatabase(file);
  try {
    let opens = 0;
    const database = createDatabase(async () => {
      opens += 1;
      return first;
    });
    await Promise.all([database.ready(), database.ready()]);
    assert.equal(opens, 1);
    assert.deepEqual(await database.read(habitLabels), [
      ['creatine', 'Kreatyna'],
      ['protein', 'Białko'],
    ]);

    await database.transaction(async (db) => {
      await db.runAsync('UPDATE habits SET label = ? WHERE id = ?', ["Białko po treningu 'A'", 'protein']);
      await db.runAsync(
        'INSERT INTO habit_logs (id, habit_id, local_date) VALUES (?, ?, ?)',
        ['log-1', 'protein', '2026-12-15'],
      );
    });
  } finally {
    await first.closeAsync();
  }

  const second = openTestDatabase(file);
  try {
    const database = createDatabase(async () => second);
    await database.ready();
    assert.deepEqual(await database.read(habitLabels), [
      ['creatine', 'Kreatyna'],
      ['protein', "Białko po treningu 'A'"],
    ]);
    assert.equal((await database.read((db) => db.getFirstAsync('PRAGMA user_version'))).user_version, 1);
    assert.equal((await database.read((db) => db.getFirstAsync('PRAGMA journal_mode'))).journal_mode, 'wal');
    assert.equal((await database.read((db) => db.getFirstAsync('PRAGMA foreign_keys'))).foreign_keys, 1);
    assert.equal(
      (await database.read((db) => db.getFirstAsync('SELECT local_date FROM habit_logs'))).local_date,
      '2026-12-15',
    );
  } finally {
    await second.closeAsync();
  }
});

test('klucz obcy wycofuje całą transakcję, a oczekujące operacje działają po rollbacku', async (context) => {
  const connection = openTestDatabase(databaseFile(context));
  try {
    const database = createDatabase(async () => connection);
    const entered = Promise.withResolvers();
    const release = Promise.withResolvers();
    const failed = database.transaction(async (db) => {
      await db.runAsync('UPDATE habits SET label = ? WHERE id = ?', ['Tymczasowe', 'protein']);
      entered.resolve();
      await release.promise;
      await db.runAsync(
        'INSERT INTO habit_logs (id, habit_id, local_date) VALUES (?, ?, ?)',
        ['invalid', 'missing', '2026-12-15'],
      );
    });
    const failedAssertion = assert.rejects(failed, /FOREIGN KEY constraint failed/);

    await Promise.race([entered.promise, failed]);
    const read = database.read(habitLabels);
    const write = database.transaction((db) =>
      db.runAsync('UPDATE habits SET label = ? WHERE id = ?', ['Zapisane', 'protein']),
    );
    release.resolve();

    await failedAssertion;
    assert.deepEqual(await read, [['creatine', 'Kreatyna'], ['protein', 'Białko']]);
    await write;
    assert.deepEqual(await database.read(habitLabels), [
      ['creatine', 'Kreatyna'],
      ['protein', 'Zapisane'],
    ]);
  } finally {
    await connection.closeAsync();
  }
});

test('nieudana migracja zachowuje plik i wersję oraz blokuje odczyty aplikacji', async (context) => {
  const file = databaseFile(context);
  const existing = new DatabaseSync(file);
  try {
    existing.exec("CREATE TABLE settings (marker TEXT); INSERT INTO settings VALUES ('zachowany');");
    const database = createDatabase(async () => openTestDatabase(file));
    await assert.rejects(database.ready(), /table settings already exists/);
    await assert.rejects(database.read(habitLabels), /table settings already exists/);

    assert.equal(existing.prepare('PRAGMA user_version').get().user_version, 0);
    assert.equal(existing.prepare('SELECT marker FROM settings').get().marker, 'zachowany');
    assert.equal(existing.prepare("SELECT name FROM sqlite_schema WHERE name = 'habits'").get(), undefined);
  } finally {
    existing.close();
  }
});
