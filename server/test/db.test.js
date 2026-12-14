import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';

test('blank configuration fails before contacting MongoDB', async (t) => {
  const connect = t.mock.method(mongoose, 'connect', async () => {});
  await assert.rejects(connectDB('  '), /MONGODB_URI is required/);
  assert.equal(connect.mock.callCount(), 0);
});

test('connection failures hide driver details', async (t) => {
  const uri = 'mongodb://user:secret@localhost/test';
  t.mock.method(mongoose, 'connect', async (value) => {
    throw new Error('Failed to connect to ' + value);
  });
  await assert.rejects(connectDB(uri), (error) => {
    assert.match(error.message, /MongoDB connection failed/);
    assert.doesNotMatch(error.stack, /secret/);
    return true;
  });
});

test('DNS timeouts give actionable guidance without revealing the host', async (t) => {
  t.mock.method(mongoose, 'connect', async () => {
    throw Object.assign(new Error('querySrv private-host'), {
      code: 'ETIMEOUT', syscall: 'querySrv'
    });
  });
  await assert.rejects(connectDB('mongodb://localhost/test'), {
    message: 'MongoDB DNS lookup timed out. Check DNS and network connectivity.'
  });
});

test('server selection exposes the socket code without raw details', async (t) => {
  const node = { error: { cause: { code: 'EACCES', message: 'private-host' } } };
  t.mock.method(mongoose, 'connect', async () => {
    throw Object.assign(new Error('private-host'), {
      name: 'MongooseServerSelectionError',
      reason: { servers: new Map([['private-host', node]]) }
    });
  });
  await assert.rejects(connectDB('mongodb://localhost/test'), error => {
    assert.equal(error.name, 'MongooseServerSelectionError');
    assert.equal(error.code, 'EACCES');
    assert.match(error.message, /Outbound connection denied/);
    assert.doesNotMatch(error.stack, /private-host/);
    return true;
  });
});

test('untrusted error names and codes cannot enter startup logs', async (t) => {
  t.mock.method(mongoose, 'connect', async () => {
    throw { name: 'private', code: 'private', message: 'private' };
  });
  await assert.rejects(connectDB('mongodb://localhost/test'), {
    name: 'MongoDBError', code: 'UNKNOWN', message: /^MongoDB connection failed\.(?!.*private)/
  });
});

test('startup waits for MongoDB before listening', async (t) => {
  t.mock.method(console, 'log', () => {});
  const { default: app } = await import('../app.js');
  process.env.MONGODB_URI = 'mongodb://localhost/test';
  process.env.PORT = '5000';
  const events = [];
  const connect = t.mock.method(mongoose, 'connect', async () => {
    await new Promise(resolve => setImmediate(resolve));
    events.push('connected');
  });
  t.mock.method(app, 'listen', () => events.push('listening'));
  await import('../server.js');
  assert.equal(connect.mock.calls[0].arguments[0], 'mongodb://localhost/test');
  assert.deepEqual(events, ['connected', 'listening']);
});
