import { useEffect, useState } from 'react'
import RunbookForm from './RunbookForm.jsx'
import Simulation from './Simulation.jsx'
import VersionHistory from './VersionHistory.jsx'
import Icon from './Icon.jsx'
import './Runbooks.css'

async function request(path = '', method = 'GET', body) {
  const response = await fetch('/api/runbooks' + path, {
    method, signal: AbortSignal.timeout(15000),
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) throw new Error(result?.message || 'Check the API connection and try again.')
  return result
}

function Metadata({ book }) {
  return <span className="rbActions rbMeta">
    <span className={book.status}>{book.status}</span>
    <span>{[book.service, book.category, new Date(book.updatedAt).toLocaleDateString()].filter(Boolean).join(' · ')}</span>
  </span>
}

function Library({ open, busy }) {
  const [books, setBooks] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    request().then(data => {
      if (active) setBooks(data)
    }).catch(() => {
      if (active) setBooks(false)
    })
    return () => { active = false }
  }, [attempt])

  return <>
    <div className="rbActions">
      <h2>Runbook library</h2>
      <button disabled={busy} className="primary" onClick={() => open()}>Create Runbook</button>
    </div>
    {books === null ? <p role="status">Loading runbooks…</p> :
      books === false ? <div role="alert">Couldn’t load runbooks. Check the API connection.
        <button onClick={() => { setBooks(null); setAttempt(attempt + 1) }}>Retry</button>
      </div> :
      !books.length ? <div className="empty">
        <span><Icon name="runbooks" size={28} /></span>
        <h3>No runbooks yet</h3><p>Create your first runbook to document a procedure.</p>
      </div> :
      books.map(book => <button className="rbRow" key={book._id} disabled={busy} onClick={() => open(book)}>
        <strong>{book.title}</strong><Metadata book={book} /><Icon name="next" size={16} />
      </button>)}
  </>
}

function Details({ book, edit, remove, back, busy, start, perform }) {
  const [quality, setQuality] = useState(null)
  const [history, setHistory] = useState(null)

  if (history) return <VersionHistory history={history} back={() => setHistory(null)} />

  function analyze() {
    setQuality(null)
    perform('Checking quality…', async () => {
      const result = await request('/' + book._id + '/quality')
      if (result.runbookUpdatedAt !== book.updatedAt) {
        throw new Error('Runbook changed. Reopen it from the library to check the latest version.')
      }
      setQuality(result)
    })
  }

  return <>
    <div className="rbActions">
      <button disabled={busy} onClick={back}>All runbooks</button>
      <button disabled={busy} onClick={() => perform('Loading versions...', async () => {
        setHistory(await request('/' + book._id + '/versions'))
      })}>Version History</button>
      <button disabled={busy} onClick={analyze}>Analyze Quality</button>
      <button disabled={busy || !book.steps.length} onClick={start}>Start Simulation</button>
      <button disabled={busy} className="primary" onClick={edit}>Edit</button>
      <button disabled={busy} className="danger" onClick={remove}>Delete</button>
    </div>
    <h2>{book.title}</h2>
    <strong>Version {book.version ?? 1}</strong>
    <Metadata book={book} />
    <p>{book.description}</p>
    {quality && <section className="rbStep" aria-live="polite">
      <h3>Quality score {quality.score}/100</h3>
      <p>Each passed check earns {quality.pointsPerCheck} points. A runbook with no steps earns 0.</p>
      {quality.checks.map(check => <div key={check.label}>
        <strong className={check.passed ? 'published' : 'danger'}>{check.passed ? 'Passed' : 'Failed'}</strong>
        {' '}{check.label}
        {!check.passed && <p>{check.suggestion}</p>}
      </div>)}
    </section>}
    <h3>Steps</h3>
    {!book.steps.length && <p>Add a step to start a simulation.</p>}
    {book.steps.map((step, index) => <article className="rbStep" key={index}>
      <h3>{index + 1}. {step.title}</h3>
      <p>{step.instruction}</p>
      <strong>Expected outcome</strong>
      <p>{step.expectedOutcome}</p>
    </article>)}
  </>
}

export default function Runbooks() {
  const [book, setBook] = useState(null)
  const [editing, setEditing] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function reset() {
    setNotice('')
    setError('')
  }
  async function perform(label, action) {
    reset()
    setBusy(label)
    try {
      await action()
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err.name === 'Error' ? err.message : 'Connection interrupted. Check the library before retrying.')
    } finally {
      setBusy('')
    }
  }
  function open(item) {
    if (!item) {
      reset()
      setEditing(true)
    } else {
      perform('Loading runbook…', async () => setBook(await request('/' + item._id)))
    }
  }
  function save(data) {
    perform('Saving…', async () => {
      setBook(await request(book ? '/' + book._id : '', book ? 'PATCH' : 'POST', data))
      setEditing(false)
      setNotice(book ? 'Runbook updated.' : 'Runbook created.')
    })
  }
  function remove() {
    if (!window.confirm('Permanently delete “' + book.title + '”?')) return
    perform('Deleting…', async () => {
      await request('/' + book._id, 'DELETE')
      setBook(null)
      setNotice('Runbook deleted.')
    })
  }

  return <section className="panel rb">
    {(notice || busy) && <p role="status">{notice || busy}</p>}
    {error && !editing && <p role="alert">{error}</p>}
    {editing ? <RunbookForm book={book} busy={!!busy} error={error} onSave={save}
      onCancel={() => { reset(); setEditing(false) }} /> :
      simulating ? <Simulation book={book} back={() => setSimulating(false)}
        save={outcomes => request('/' + book._id + '/simulations', 'POST', {
          outcomes, runbookUpdatedAt: book.updatedAt,
        })} /> :
      book ? <Details book={book} busy={!!busy} remove={remove} perform={perform}
        start={() => { reset(); setSimulating(true) }}
        edit={() => { reset(); setEditing(true) }} back={() => { reset(); setBook(null) }} /> :
        <Library busy={!!busy} open={open} />}
  </section>
}
