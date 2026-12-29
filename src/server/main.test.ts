import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { type AddressInfo, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { text } from 'node:stream/consumers';
import { expect, test } from 'vitest';

test.each([
  { program: 'main.ts', setting: 'VOYAGE_EYE_API_PORT' },
  { program: '../../scripts/start.ts', setting: 'VOYAGE_EYE_PORT' },
])(
  '$program changes nothing when the port is used, probably by another copy of the app',
  async ({ program, setting }) => {
    const folder = mkdtempSync(join(tmpdir(), 'server-'));
    const file = join(folder, 'voyage-eye.sqlite');
    // Of version 1, which the server converts when it starts.
    const db = new DatabaseSync(file);
    db.exec(`
    CREATE TABLE journeys (id TEXT PRIMARY KEY, service_date TEXT NOT NULL, journey TEXT NOT NULL);
    PRAGMA user_version = 1;
  `);
    db.close();
    const before = readFileSync(file);

    const other = createServer().listen(0, '127.0.0.1');
    try {
      await once(other, 'listening');
      const { port } = other.address() as AddressInfo;
      const server = spawn(process.execPath, [join(import.meta.dirname, program)], {
        env: { ...process.env, [setting]: String(port), VOYAGE_EYE_DATA: folder },
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      const [message, [exitCode]] = await Promise.all([text(server.stderr), once(server, 'exit')]);
      expect(message).toContain(`Port ${port} is used. Another copy of Voyage Eye is probably running: stop it first`);
      expect(exitCode).toBe(1);
      expect(readdirSync(folder)).toEqual(['voyage-eye.sqlite']);
      expect(readFileSync(file).equals(before)).toBe(true);
    } finally {
      other.close();
      rmSync(folder, { recursive: true });
    }
  },
);
