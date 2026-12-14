import { useEffect, useState } from 'react'
import SimulationReport from './SimulationReport.jsx'

// Both dashboard lists use the same loading, failure and cancellation rules.
// eslint-disable-next-line react-refresh/only-export-components
export async function loadRecords(url, signal, onCount) {
  onCount?.(undefined)
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    })
    if (!response.ok) throw new Error('List request failed')
    const records = await response.json()
    if (!Array.isArray(records) || !records.every(item => typeof item?._id === 'string' && item._id)) {
      throw new Error('Invalid list response')
    }
    if (!signal.aborted) onCount?.(records.length)
    return records
  } catch {
    if (!signal.aborted) onCount?.(null)
    return null
  }
}

export default function SimulationHistory({ limit, onCount }) {
  const [records, setRecords] = useState(null)
  const [reportId, setReportId] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    loadRecords('/api/runbooks/simulations', controller.signal, onCount).then(data => {
      if (controller.signal.aborted) return
      if (data) setRecords(data)
      else setFailed(true)
    })
    return () => controller.abort()
  }, [attempt, onCount])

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

  return <HistoryTable records={records} limit={limit} setReportId={setReportId} />
}

export function HistoryTable({ records, limit, setReportId }) {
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
