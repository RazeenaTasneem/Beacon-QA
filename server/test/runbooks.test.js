import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import app from '../app.js';
import Runbook from '../models/Runbook.js';
import Simulation from '../models/Simulation.js';

const step = { title: 'Check', instruction: 'Read logs', expectedOutcome: 'No errors' };

test('model trims titles, defaults to draft and validates steps', async () => {
  const book = new Runbook({ title: '  Readiness  ' });
  await book.validate();
  assert.equal(book.title, 'Readiness');
  assert.equal(book.status, 'draft');
  assert.equal(book.steps.length, 0);
  for (const fields of [{ title: ' ' }, { status: 'unknown' }, { steps: [{}] }]) {
    await assert.rejects(new Runbook({ title: 'Test', ...fields }).validate(), { name: 'ValidationError' });
  }
});

async function api(t) {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  return async (method, path, status, body) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/runbooks' + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    assert.equal(response.status, status);
    return response.json();
  };
}

test('activity orders real version timestamps and counts creation once', async t => {
  const request = await api(t);
  t.mock.method(Simulation.Query.prototype, 'exec', async () => [
    { _id: 's1', runbook: 'a', runbookTitle: 'Saved', outcomes: ['Completed', 'Blocked'], createdAt: new Date(3500) },
    { _id: 's2', runbook: 'b', outcomes: ['Completed'], createdAt: new Date(1500) }
  ]);
  const first = new Date(1000);
  const middle = new Date(2000);
  const last = new Date(3000);
  t.mock.method(Runbook.Query.prototype, 'exec', async () => [
    { _id: 'a', title: 'Latest', createdAt: first, updatedAt: last, history: [
      { title: 'Original', createdAt: first }, { title: 'Edited', createdAt: middle }
    ] },
    { _id: 'b', title: 'New', createdAt: new Date(2500), updatedAt: new Date(2500) },
    { _id: 'c', title: 'Undated' }
  ]);
  assert.deepEqual(await request('GET', '/activity', 200), [
    { simulationId: 's1', runbookId: 'a', title: 'Saved', action: 'Blocked', date: new Date(3500).toISOString() },
    { runbookId: 'a', title: 'Latest', action: 'Updated', date: last.toISOString() },
    { runbookId: 'b', title: 'New', action: 'Created', date: new Date(2500).toISOString() },
    { runbookId: 'a', title: 'Edited', action: 'Updated', date: middle.toISOString() },
    { simulationId: 's2', runbookId: 'b', title: 'New', action: 'Completed', date: new Date(1500).toISOString() },
    { runbookId: 'a', title: 'Original', action: 'Created', date: first.toISOString() }
  ]);
});

test('activity handles empty data, limits results and hides database errors', async t => {
  const request = await api(t);
  const runs = [];
  t.mock.method(Simulation.Query.prototype, 'exec', async () => runs);
  const books = [];
  const query = t.mock.method(Runbook.Query.prototype, 'exec', async () => books);
  assert.deepEqual(await request('GET', '/activity', 200), []);
  for (let i = 0; i < 11; i++) books.push({ _id: i, title: String(i), createdAt: new Date(i) });
  runs.push({ _id: 's', runbook: 12, outcomes: ['Completed'], createdAt: new Date(12) });
  const events = await request('GET', '/activity', 200);
  assert.equal(events[0].title, 'Deleted runbook');
  assert.deepEqual(events.map(event => event.runbookId), [12, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  query.mock.mockImplementation(async () => { throw new Error('private'); });
  assert.deepEqual(await request('GET', '/activity', 500), { message: 'Internal Server Error' });
});

test('quality reads saved steps and reports a missing runbook', async t => {
  const request = await api(t);
  const id = new mongoose.Types.ObjectId().toString();
  const updatedAt = new Date();
  t.mock.method(Runbook, 'findById', async key =>
    key === id ? { steps: [step, step], updatedAt } : null);
  const result = await request('GET', '/' + id + '/quality', 200);
  assert.equal(result.score, 75);
  assert.equal(result.runbookUpdatedAt, updatedAt.toISOString());
  await request('GET', '/' + new mongoose.Types.ObjectId() + '/quality', 404);
});

test('history requests newest runs first and summarizes saved outcomes even after deletion', async t => {
  const request = await api(t);
  t.mock.method(Simulation.Query.prototype, 'exec', async function () {
    assert.deepEqual(this.getOptions().sort, { createdAt: -1, _id: -1 });
    assert.deepEqual(this.getPopulatedPaths(), ['runbook']);
    return [
      { _id: '2', createdAt: new Date('2026-02-02'), runbook: { title: 'Recovery' }, outcomes: ['Blocked', 'Completed'] },
      { _id: '1', createdAt: new Date('2026-02-01'), runbook: null, outcomes: ['Completed'] }
    ];
  });
  assert.deepEqual(await request('GET', '/simulations', 200), [
    { _id: '2', createdAt: '2026-02-02T00:00:00.000Z', runbookTitle: 'Recovery',
      total: 2, completed: 1, blocked: 1, status: 'Blocked' },
    { _id: '1', createdAt: '2026-02-01T00:00:00.000Z', runbookTitle: 'Deleted runbook',
      total: 1, completed: 1, blocked: 0, status: 'Completed' }
  ]);
});

test('history returns an empty list when there are no simulations', async t => {
  const request = await api(t);
  t.mock.method(Simulation.Query.prototype, 'exec', async () => []);
  assert.deepEqual(await request('GET', '/simulations', 200), []);
});

test('history hides database error details', async t => {
  const request = await api(t);
  t.mock.method(Simulation.Query.prototype, 'exec', async () => { throw new Error('driver details'); });
  assert.deepEqual(await request('GET', '/simulations', 500), { message: 'Internal Server Error' });
});

test('rejects malformed fields, Mongo operators and invalid IDs', async t => {
  const request = await api(t);
  for (const method of ['GET', 'DELETE', 'PATCH']) await request(method, '/bad', 400);
  await request('POST', '', 400, { description: 'missing title' });
  for (const body of [{}, { title: ' ' }, { service: 5 }, { status: 'ready' },
    { steps: {} }, { steps: [null] }, { steps: [{ ...step, instruction: '' }] }, { $set: {} }]) {
    assert.ok((await request('PATCH', '/' + new mongoose.Types.ObjectId(), 400, body)).message);
  }
});

test('simulation saves ordered results and derives the final status', async t => {
  const request = await api(t);
  const book = new Runbook({ title: 'Checks', steps: [step, step], updatedAt: new Date() });
  const path = '/' + book.id + '/simulations';
  const runbookUpdatedAt = book.updatedAt.toISOString();
  t.mock.method(Runbook, 'findById', async () => book);
  const create = t.mock.method(Simulation, 'create', async fields => {
    const simulation = new Simulation(fields);
    await simulation.validate();
    return simulation;
  });
  for (const outcomes of [[], ['Completed'], ['Skipped', 'Blocked'], 'Completed']) {
    await request('POST', path, 400, { outcomes, runbookUpdatedAt });
  }
  const outcomes = ['Blocked', 'Completed'];
  await request('POST', path, 409, { outcomes, runbookUpdatedAt: new Date(0).toISOString() });
  assert.equal(create.mock.callCount(), 0);
  assert.deepEqual(await request('POST', path, 201, { outcomes, runbookUpdatedAt }),
    { total: 2, completed: 1, blocked: 1, status: 'Blocked' });
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    runbook: book._id, outcomes, runbookUpdatedAt, runbookTitle: book.title, steps: book.steps
  });
  assert.deepEqual(await request('POST', path, 201, {
    outcomes: ['Completed', 'Completed'], runbookUpdatedAt
  }), { total: 2, completed: 2, blocked: 0, status: 'Completed' });
});

test('runbook lifecycle through HTTP and Mongoose', async t => {
  if (process.env.RUNBOOK_ATLAS_TEST === '1') {
    const dbName = 'beacon_test_' + new mongoose.Types.ObjectId();
    assert.ok(process.env.MONGODB_URI, 'MONGODB_URI missing');
    try {
      await mongoose.connect(process.env.MONGODB_URI, { dbName });
    } catch (error) {
      throw new Error('Atlas connection failed: ' + error.name + ' ' + (error.code ?? ''));
    }
    t.after(async () => {
      try {
        assert.equal(mongoose.connection.name, dbName);
        await Runbook.collection.drop();
      } finally {
        await mongoose.disconnect();
      }
    });
    assert.equal(mongoose.connection.name, dbName);
  } else {
    // Stub only collection I/O so Mongoose still casts queries and sets timestamps.
    let row;
    const matches = filter => row && row._id.equals(filter._id);
    const mock = (name, fn) => t.mock.method(Runbook.collection, name, fn);
    mock('insertOne', async doc => { row = doc; return { insertedId: doc._id }; });
    mock('find', () => ({ toArray: async () => row ? [row] : [] }));
    function project(options) {
      const result = { ...row };
      if (options.projection?.history === 0) delete result.history;
      return result;
    }
    mock('findOne', async (filter, options) => matches(filter) ? project(options) : null);
    mock('findOneAndUpdate', async (filter, update, options) => {
      if (!matches(filter) || filter.version !== row.version) return null;
      (row.history ??= []).push(update.$push.history);
      Object.assign(row, update.$set);
      return project(options);
    });
    mock('findOneAndDelete', async filter => {
      if (!matches(filter)) return null;
      const removed = row;
      row = null;
      return removed;
    });
  }
  const request = await api(t);
  assert.deepEqual(await request('GET', '', 200), []);
  const steps = [step, { ...step, title: 'Verify' }];
  const created = await request('POST', '', 201, { title: 'Lifecycle', service: 'API', steps });
  const path = '/' + created._id;
  assert.equal(created.version, 1);
  assert.deepEqual(await request('GET', path + '/versions', 200), []);
  assert.ok(created.createdAt && created.updatedAt);
  assert.deepEqual(await request('GET', '', 200), [created]);
  assert.deepEqual(await request('GET', path, 200), created);
  const edited = await request('PATCH', path, 200, { status: 'published', steps: steps.reverse() });
  assert.equal(edited.service, 'API');
  assert.equal(edited.version, 2);
  assert.equal('history' in edited, false);
  assert.equal(edited.status, 'published');
  assert.deepEqual(edited.steps, steps);
  assert.deepEqual(await request('GET', path, 200), edited);
  await request('PATCH', path, 400, { version: 4 });
  const latest = await request('PATCH', path, 200, { title: 'Updated' });
  assert.equal(latest.version, 3);
  const history = await request('GET', path + '/versions', 200);
  assert.deepEqual(history.map(item => item.version), [2, 1]);
  assert.deepEqual(history[0].steps, edited.steps);
  assert.deepEqual(history[1], {
    runbook: created._id, version: 1, createdAt: created.updatedAt, title: created.title,
    service: 'API', category: '', description: '', status: 'draft', steps: created.steps
  });
  assert.deepEqual(await request('GET', path + '/versions/1', 200), history[1]);
  await request('GET', path + '/versions/0', 400);
  await request('GET', path + '/versions/3', 404);
  assert.deepEqual(await request('GET', path, 200), latest);
  await request('DELETE', path, 200);
  await request('GET', path, 404);
  await request('PATCH', path, 404, { title: 'Gone' });
  await request('DELETE', path, 404);
  await request('GET', path + '/versions', 404);
});

test('legacy edits match missing version and stale writers cannot append again', async t => {
  const request = await api(t);
  const legacy = { _id: new mongoose.Types.ObjectId(), title: 'Original', updatedAt: new Date(),
    status: 'draft', steps: [] };
  const path = '/' + legacy._id;
  t.mock.method(Runbook.collection, 'findOne', async () => ({ ...legacy }));
  const saved = [];
  t.mock.method(Runbook.collection, 'findOneAndUpdate', async (filter, update) => {
    assert.deepEqual(filter.version, { $exists: false });
    if (saved.length) return null;
    saved.push(update.$push.history);
    return { ...legacy, ...update.$set };
  });
  assert.equal((await request('PATCH', path, 200, { title: 'Next' })).version, 2);
  await request('PATCH', path, 409, { title: 'Stale' });
  assert.deepEqual(saved.map(item => item.version), [1]);
});

test('report uses saved steps and outcomes in order, or the exact legacy version', async t => {
  const request = await api(t);
  const id = new mongoose.Types.ObjectId();
  const path = '/simulations/' + id;
  const date = new Date(1000);
  const steps = [step, { ...step, title: 'Verify' }];
  const run = { runbookTitle: 'Original', steps, createdAt: date, runbookUpdatedAt: date,
    runbook: id, outcomes: ['Blocked', 'Completed'] };
  t.mock.method(Simulation.Query.prototype, 'exec', async function () {
    assert.equal(String(this.getFilter()._id), String(id));
    return run;
  });
  const expected = {
    runbookTitle: 'Original', createdAt: date.toISOString(),
    total: 2, completed: 1, blocked: 1, status: 'Blocked',
    steps: [{ ...step, outcome: 'Blocked' }, { ...steps[1], outcome: 'Completed' }]
  };
  assert.deepEqual(await request('GET', path, 200), expected);
  delete run.steps;
  delete run.runbookTitle;
  const book = { title: 'Edited', updatedAt: new Date(2000), steps: [...steps].reverse(),
    history: [{ createdAt: date, steps, title: 'Original' }] };
  t.mock.method(Runbook.Query.prototype, 'exec', async () => book);
  assert.deepEqual(await request('GET', path, 200), expected);
  book.history = [];
  assert.deepEqual((await request('GET', path, 200)).steps, run.outcomes.map(outcome => ({ outcome })));
});

test('report rejects invalid IDs and handles missing records and database errors', async t => {
  const request = await api(t);
  const path = '/simulations/' + new mongoose.Types.ObjectId();
  const query = t.mock.method(Simulation.Query.prototype, 'exec', async () => null);
  await request('GET', '/simulations/bad', 400);
  assert.equal(query.mock.callCount(), 0);
  await request('GET', path, 404);
  query.mock.mockImplementation(async () => { throw new Error('private'); });
  assert.deepEqual(await request('GET', path, 500), { message: 'Internal Server Error' });
});
