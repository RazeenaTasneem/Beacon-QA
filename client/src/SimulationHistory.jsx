import { useEffect, useState } from 'react'
import SimulationReport from './SimulationReport.jsx'

export default function SimulationHistory({ limit }) {
  const [records, setRecords] = useState(null)
  const [reportId, setReportId] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/runbooks/simulations', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (!response.ok) throw new Error('History request failed')
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid history response')
        if (!controller.signal.aborted) setRecords(data)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    load()
    return () => controller.abort()
  }, [attempt])

  if (reportId) return <SimulationReport id={reportId} onBack={() => setReportId(null)} />
  if (failed) return (
    <div className="empty" role="alert">
      <p>Couldn’t load simulation history. Check the API connection and try again.</p>
      <button className="historyRetry" onClick={() => {
        setFailed(false)
        setAttempt(value => value + 1)
      }}>Retry</button>
    </div>
  )
  if (!records) return <p className="empty" role="status">Loading simulation history…</p>
  if (!records.length) return (
    <div className="empty">
      <h3>No saved simulations yet</h3>
      <p>Open a runbook and finish a simulation to see its results here.</p>
    </div>
  )

  return (
    <div className="historyTable">
      <table aria-label="Simulation history">
        <thead>
          <tr>
            <th>Runbook</th><th>Simulation date</th><th>Total steps</th>
            <th>Completed</th><th>Blocked</th><th>Final status</th>
            {!limit && <th>Report</th>}
          </tr>
        </thead>
        <tbody>
          {records.slice(0, limit).map(run => (
            <tr key={run._id}>
              <th scope="row">{run.runbookTitle}</th>
              <td><time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time></td>
              <td>{run.total}</td><td>{run.completed}</td><td>{run.blocked}</td>
              <td className={run.blocked ? 'blocked' : 'completed'}>{run.status}</td>
              {!limit && <td><button className="reportLink" onClick={() => {
                setReportId(run._id)
                window.scrollTo(0, 0)
              }}>View report</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
