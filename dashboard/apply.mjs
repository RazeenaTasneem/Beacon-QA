import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const runbookFiles = ['src/Runbooks.jsx', 'src/RunbookForm.jsx', 'src/Runbooks.css', 'src/Simulation.jsx', 'src/VersionHistory.jsx']
const files = [...runbookFiles, 'src/SimulationHistory.jsx', 'src/SimulationReport.jsx', 'src/SimulationReport.css',
  'index.html', 'vite.config.js', 'src/App.jsx', 'src/App.css', 'src/index.css',
  'src/RecentActivity.jsx', 'src/BackendStatus.jsx', 'src/Icon.jsx', 'public/beacon.svg', 'public/coast.svg']
const pending = []
for (const file of files) {
  const source = fileURLToPath(new URL(file, import.meta.url))
  const target = fileURLToPath(new URL('../client/' + file, import.meta.url))
  const data = readFileSync(source)
  if (existsSync(target) && data.equals(readFileSync(target))) continue
  pending.push({source, target})
}
if (process.argv.includes('--apply')) {
  for (const {source, target} of pending) copyFileSync(source, target)
  console.log('Applied', pending.length, 'dashboard files.')
} else {
  console.log('Pending files:', pending.map(item => item.target))
}
