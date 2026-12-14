import { useEffect, useRef, useState } from 'react'
import BackendStatus from './BackendStatus.jsx'
import Icon from './Icon.jsx'
import './App.css'
import Runbooks from './Runbooks.jsx'
import SimulationHistory, { loadRecords } from './SimulationHistory.jsx'
import RecentActivity from './RecentActivity.jsx'

const sections = [
  { id: 'dashboard', title: 'Dashboard' },
  { id: 'runbooks', title: 'Runbooks' },
  { id: 'simulations', title: 'Simulations', empty: 'Start a simulation', note: 'Open a runbook with steps and select Start Simulation.' },
  { id: 'history', title: 'Simulation History', metric: 'Executions' },
  { id: 'analytics', title: 'Analytics', empty: 'No analytics yet', note: 'Quality and performance trends will appear once scoring is available.' },
]

function Navigation({ current, guide }) {
  return (
    <aside id="navigation">
      <a className="brand" href="#dashboard"><img src="/beacon.svg" alt="" />Beacon-QA</a>
      <nav aria-label="Workspace">
        <small>Workspace</small>
        {sections.map(({ id, title }) => (
          <a key={id} href={'#' + id} aria-current={current === id ? 'page' : undefined}>
            <Icon name={id} />{title}
          </a>
        ))}
      </nav>
      <button className="help" onClick={guide}><Icon name="guide" />Workspace guide</button>
    </aside>
  )
}

function EmptyState({ section }) {
  return (
    <div className="empty">
      <span><Icon name={section.id} size={28} /></span>
      <h3>{section.empty}</h3>
      <p>{section.note}</p>
    </div>
  )
}

export function DashboardCards({ runbooks, simulations }) {
  const counts = { runbooks, simulations }
  return (
    <div className="cards">
      {sections.slice(1, 4).map(({ id, title, metric }) => (
        <a className={'card ' + id} key={id} href={'#' + id}>
          <span><Icon name={id} size={22} /></span>
          <strong>{metric || title}</strong>
          <Icon name="next" size={16} />
          {id === 'history' ? <div>View simulation history</div> :
            <div role="status" aria-label={title}>
              {counts[id] === undefined ? 'Loading…' :
                counts[id] === null ? 'Unavailable' : <b>{counts[id]}</b>}
            </div>}
        </a>
      ))}
    </div>
  )
}

function Dashboard({ guide }) {
  const [runbooks, setRunbooks] = useState()
  const [simulations, setSimulations] = useState()

  useEffect(() => {
    const controller = new AbortController()
    loadRecords('/api/runbooks', controller.signal, setRunbooks)
    return () => controller.abort()
  }, [])

  return (
    <>
      <section className="welcome">
        <h2>Welcome to Beacon-QA</h2>
        <p>Your workspace for runbook quality assurance and incident rehearsal.</p>
        <button onClick={guide}>Getting started <Icon name="arrow" size={17} /></button>
      </section>
      <DashboardCards runbooks={runbooks} simulations={simulations} />
      <RecentActivity />
      <section className="panel">
        <div className="panelTitle">
          <h2>Recent executions</h2>
          <a href="#history">View history <Icon name="arrow" size={16} /></a>
        </div>
        <SimulationHistory limit={3} onCount={setSimulations} />
      </section>
    </>
  )
}

function currentSection() {
  return sections.find(item => item.id === window.location.hash.slice(1)) ?? sections[0]
}

export default function App() {
  const [page, setPage] = useState(currentSection)
  const [open, setOpen] = useState(false)
  const dialog = useRef(null)
  const guide = () => dialog.current.showModal()
  useEffect(() => {
    const change = () => {
      setPage(currentSection())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  return (
    <div className={open ? 'layout open' : 'layout'} onKeyDown={e => {
      if (e.key === 'Escape') setOpen(false)
    }}>
      <header>
        <button className="menu" aria-label="Toggle navigation" aria-expanded={open}
          aria-controls="navigation" onClick={() => setOpen(!open)}>
          <Icon name={open ? 'close' : 'menu'} />
          Beacon-QA
        </button>
        <div className="crumb">Workspace <Icon name="next" size={14} /><strong>{page.title}</strong></div>
        <BackendStatus />
      </header>
      <div className="sidebar" onClick={() => setOpen(false)}>
        <Navigation current={page.id} guide={guide} />
      </div>
      <main>
        <div className="heading">
          <h1>{page.title}</h1>
          <span><Icon name="calendar" size={17} />{new Date().toLocaleDateString('en-US', {
            weekday: 'long', month: 'short', day: 'numeric', year: 'numeric',
          })}</span>
        </div>
        {page.id === 'dashboard' ? <Dashboard guide={guide} /> :
          page.id === 'runbooks' ? <Runbooks /> :
          page.id === 'history' ? <section className="panel"><SimulationHistory /></section> :
          <section className="panel"><EmptyState section={page} /></section>}
      </main>
      <dialog ref={dialog} aria-labelledby="guide-title">
        <button aria-label="Close guide" onClick={() => dialog.current.close()}><Icon name="close" /></button>
        <h2 id="guide-title">Workspace guide</h2>
        <h3>Check the connection</h3>
        <p>The top bar checks the API every 30 seconds. Use the refresh button to check again after starting the backend.</p>
        <h3>Explore the workspace</h3>
        <p>Open Runbooks to create a procedure, edit its steps or start a simulation.</p>
        <h3>Prepare a runbook</h3>
        <p>Choose an incident and outline its warning signs, troubleshooting steps and recovery checks for your first rehearsal.</p>
      </dialog>
    </div>
  )
}
