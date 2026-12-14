import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import app from '../app.js';

test('API health, CORS and JSON errors', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const origin = 'http://localhost:5173';
  const health = await fetch(base + '/api/health', { headers: { origin } });
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), origin);
  const body = await health.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.message, 'Beacon-QA API is running');
  assert.equal(new Date(body.timestamp).toISOString(), body.timestamp);

  const missing = await fetch(base + '/missing');
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { message: 'Route not found' });

  const malformed = await fetch(base + '/api/health', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{'
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { message: 'Invalid JSON body' });
});
