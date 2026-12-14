const paths = {
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  runbooks: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  simulations: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M10 8l6 4-6 4z',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2',
  analytics: 'M4 20v-6m8 6V4m8 16V9',
  refresh: 'M20 10a8.5 8.5 0 0 0-15-4L3 9m0-6v6h6m-5 5a8.5 8.5 0 0 0 15 4l2-3m0 6v-6h-6',
  calendar: 'M4 5h16v16H4zM8 3v5m8-5v5M4 11h16',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  next: 'm9 6 6 6-6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M5 19 19 5',
  inbox: 'M2 13l4-9h12l4 9v7H2zM2 13h6l2 3h4l2-3h6',
  guide: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01',
}

export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
