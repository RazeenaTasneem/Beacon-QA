import { useState } from 'react'

export default function Simulation({ book, save, back }) {
  const [previous, setPrevious] = useState([])
  const [choice, setChoice] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState(null)
  const step = book.steps[previous.length]
  const number = previous.length + 1
  const last = number === book.steps.length

  async function advance() {
    if (!choice || saving) return
    const outcomes = [...previous, choice]
    if (!last) {
      setPrevious(outcomes)
      setChoice('')
      window.scrollTo(0, 0)
      return
    }
    setSaving(true)
    setError('')
    try {
      setSummary(await save(outcomes))
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err.name === 'Error' ? err.message : 'Could not confirm the save. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  if (summary) return <>
    <h2>Simulation summary</h2>
    <article className="rbStep" role="status">
      <h3>{book.title}</h3>
      <p>Total steps: {summary.total}</p>
      <p>Completed steps: {summary.completed}</p>
      <p>Blocked steps: {summary.blocked}</p>
      <strong>Final status: {summary.status}</strong>
    </article>
    <button onClick={back}>Back to runbook</button>
  </>

  return <>
    <h2>{book.title}</h2>
    <p role="status">Simulation step {number} of {book.steps.length}</p>
    <article className="rbStep">
      <h3>{step.title}</h3>
      <strong>Instruction</strong>
      <p>{step.instruction}</p>
      <strong>Expected outcome</strong>
      <p>{step.expectedOutcome}</p>
      <div className="rbActions" role="group" aria-label="Step result">
        {['Completed', 'Blocked'].map(value =>
          <button key={value} disabled={saving} aria-pressed={choice === value}
            className={choice === value ? 'primary' : ''}
            onClick={() => setChoice(value)}>{value}</button>)}
      </div>
    </article>
    {error && <p role="alert">{error}</p>}
    <div className="rbActions">
      <button disabled={saving} onClick={back}>Cancel simulation</button>
      <button className="primary" disabled={!choice || saving} onClick={advance}>
        {saving ? 'Saving…' : last ? 'Finish Simulation' : 'Next Step'}
      </button>
    </div>
  </>
}
