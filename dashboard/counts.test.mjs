import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('dashboard counts and recent executions', async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } })
  t.after(() => vite.close())
  const { DashboardCards } = await vite.ssrLoadModule('/src/App.jsx')
  const { loadRecords, HistoryTable } = await vite.ssrLoadModule('/src/SimulationHistory.jsx')
  const cards = (runbooks, simulations) =>
    renderToStaticMarkup(createElement(DashboardCards, { runbooks, simulations }))
  assert.equal(cards().match(/Loading/g).length, 2)
  assert.equal(cards(0, 0).match(/<b>0<\/b>/g).length, 2)

  const runs = Array.from({ length: 5 }, (_, i) => ({
    _id: String(i), runbookTitle: 'Book ' + i, createdAt: '2026-01-01',
    blocked: i % 2, status: i % 2 ? 'Blocked' : 'Completed',
  }))
  const states = []
  let body
  let ok = true
  t.mock.method(globalThis, 'fetch', async () => ({ ok, json: async () => body }))
  const load = () => loadRecords('/api/runbooks/simulations', new AbortController().signal,
    count => states.push(count))
  for (body of [{}, [null]]) {
    assert.equal(await load(), null)
    assert.equal(states.at(-1), null)
  }
  body = runs
  ok = false
  assert.equal(await load(), null)
  assert.match(cards(2, states.at(-1)), /<b>2<\/b>.*Unavailable/)
  assert.match(cards(null, 5), /Unavailable.*<b>5<\/b>/)
  ok = true
  const records = await load()
  assert.deepEqual(states.slice(-3), [null, undefined, 5])
  assert.match(cards(2, states.at(-1)), /<b>2<\/b>.*<b>5<\/b>/)
  const table = renderToStaticMarkup(createElement(HistoryTable, { records, limit: 3 }))
  assert.equal(table.match(/scope="row"/g).length, 3)
  body = []
  await load()
  assert.equal(states.at(-1), 0)
})
