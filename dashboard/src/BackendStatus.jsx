import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

export default function BackendStatus() {
  const [status, setStatus] = useState('Checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let retry
    const timeout = setTimeout(() => controller.abort(), 6000)
    async function check() {
      let result = 'Unreachable'
      try {
        const response = await fetch('/api/health', {
          signal: controller.signal, cache: 'no-store',
        })
        if (response.ok && (await response.json())?.status === 'ok') result = 'Connected'
      } catch {
        // Network, timeout and invalid JSON failures leave health unconfirmed.
      } finally {
        clearTimeout(timeout)
        if (active) {
          setStatus(result)
          retry = setTimeout(() => setAttempt(n => n + 1), 30000)
        }
      }
    }
    check()
    return () => {
      active = false
      clearTimeout(timeout)
      clearTimeout(retry)
      controller.abort()
    }
  }, [attempt])

  return (
    <div className="health">
      <span role="status" className={status}>Backend {status.toLowerCase()}</span>
      <button aria-label="Recheck backend connection" title="Recheck backend connection"
        disabled={status === 'Checking'} onClick={() => {
          setStatus('Checking')
          setAttempt(n => n + 1)
        }}>
        <Icon name="refresh" size={17} />
      </button>
    </div>
  )
}
