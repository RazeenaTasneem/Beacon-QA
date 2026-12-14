import { useEffect, useState } from 'react'
import './SimulationReport.css'

export default function SimulationReport({ id, onBack }) {
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/runbooks/simulations/' + encodeURIComponent(id), {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (controller.signal.aborted) return
        if (response.status === 404) {
          setError('This saved simulation could not be found.')
          return
        }
        if (!response.ok) throw new Error('Report request failed')
        const data = await response.json()
        if (!Array.isArray(data.steps) || !data.steps.length || data.steps.length !== data.total) {
          throw new Error('Invalid report')
        }
        if (!controller.signal.aborted) setReport(data)
      } catch {
        if (!controller.signal.aborted) setError('Could not load the report. Check the API connection and retry.')
      }
    }
    load()
    return () => controller.abort()
  }, [id, attempt])

  return <article className="simulationReport">
    <div className="reportActions">
      <button className="reportLink" onClick={onBack}>Back to history</button>
      {report && <button className="printReport" onClick={() => window.print()}>Print / Save as PDF</button>}
    </div>
    <h2>Beacon-QA Simulation Report</h2>
    {error ? <div role="alert">
      <p>{error}</p>
      <button className="reportLink" onClick={() => {
        setError('')
        setAttempt(value => value + 1)
      }}>Retry</button>
    </div> : !report ? <p role="status">Loading report…</p> : <>
      <h3>{report.runbookTitle}</h3>
      <p>Simulation date <time dateTime={report.createdAt}>{new Date(report.createdAt).toLocaleString()}</time></p>
      <dl>
        <div><dt>Total steps</dt><dd>{report.total}</dd></div>
        <div><dt>Completed</dt><dd>{report.completed}</dd></div>
        <div><dt>Blocked</dt><dd>{report.blocked}</dd></div>
        <div><dt>Final status</dt><dd className={report.status}>{report.status}</dd></div>
      </dl>
      <h3>Step outcomes</h3>
      {!report.steps[0].title && <p>The original runbook version is unavailable. Only saved outcomes remain.</p>}
      <ol>
        {report.steps.map((step, index) => <li key={index}>
          <strong>{step.title || 'Step ' + (index + 1)}</strong>
          <b className={step.outcome}>{step.outcome}</b>
          {step.instruction && <p>{step.instruction}</p>}
          {step.expectedOutcome && <p>Expected outcome: {step.expectedOutcome}</p>}
        </li>)}
      </ol>
    </>}
  </article>
}
