import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

export default function RecentActivity() {
  const [events, setEvents] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/runbooks/activity', {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        })
        if (!response.ok) throw new Error('Activity request failed')
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid activity')
        if (!controller.signal.aborted) setEvents(data)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    load()
    return () => controller.abort()
  }, [attempt])

  return (
    <section className="panel" aria-labelledby="recent-activity">
      <div className="panelTitle">
        <h2 id="recent-activity">Recent Activity</h2>
        <a href="#runbooks">View runbooks <Icon name="arrow" size={16} /></a>
      </div>
      {failed ? (
        <div className="empty" role="alert">
          <p>Could not load recent activity. Check the API connection and try again.</p>
          <button className="historyRetry" onClick={() => {
            setFailed(false)
            setAttempt(value => value + 1)
          }}>Retry</button>
        </div>
      ) : !events ? <p className="empty" role="status">Loading recent activity…</p>
        : <ActivityList events={events} />}
    </section>
  )
}

export function ActivityList({ events }) {
  if (!events.length) {
    return <p className="empty">Create or edit a runbook or finish a simulation to see activity here.</p>
  }
  return (
    <ol className="activityList">
      {events.map(event => (
        <li key={event.simulationId ?? event.runbookId + event.date}>
          <span className={event.action.toLowerCase()}>{event.action}</span>
          <strong>{event.simulationId && 'Simulation · '}{event.title}</strong>
          <time dateTime={event.date}>{new Date(event.date).toLocaleString()}</time>
        </li>
      ))}
    </ol>
  )
}
