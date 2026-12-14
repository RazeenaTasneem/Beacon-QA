import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('activity shows an empty message or dated runbook and simulation rows', async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false } })
  t.after(() => vite.close())
  const { ActivityList } = await vite.ssrLoadModule('/src/RecentActivity.jsx')
  const render = events => renderToStaticMarkup(createElement(ActivityList, { events }))
  assert.match(render([]), /Create or edit a runbook/)
  const date = '2026-01-01T12:00:00.000Z'
  const html = render([
    { simulationId: 's', action: 'Blocked', title: 'Recovery', date },
    { runbookId: 'r', action: 'Created', title: 'Recovery', date },
  ])
  assert.match(html, /Blocked.*Simulation .*Recovery.*Created.*Recovery/)
  assert.equal(html.split('<time ').length - 1, 2)
  assert.ok(html.includes(new Date(date).toLocaleString()))
})
