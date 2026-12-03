// npm run dev: installs what's missing, starts the backend and the frontend, and opens the browser.
// Node built-ins only, so it runs before anything is installed.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import net from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWindows = process.platform === 'win32'
const API_PORT = 8000
const WEB_PORT = 5173
const APP_URL = `http://localhost:${WEB_PORT}`
const STARTUP_LIMIT_MS = 300_000 // The first run installs the Python packages, which can take a few minutes.

function fail(message) {
  console.error(`ERROR: ${message}`)
  process.exit(1)
}

// 1. Node 24 or later, and uv on the path.
const nodeMajor = Number(process.versions.node.split('.')[0])
if (nodeMajor < 24) {
  fail(
    `Accountable needs Node.js 24 or later, and this is Node.js ${process.versions.node}. Install a newer version from https://nodejs.org and try again.`,
  )
}
const uvCheck = spawnSync('uv', ['--version'], { stdio: 'ignore' })
if (uvCheck.error || uvCheck.status !== 0) {
  fail('Accountable needs uv to run its Python backend. Install it from https://docs.astral.sh/uv/ and try again.')
}

// 2. npm install when node_modules is missing or older than package-lock.json.
const installedMarker = join(root, 'node_modules', '.package-lock.json')
const lockFile = join(root, 'package-lock.json')
if (!existsSync(installedMarker) || statSync(lockFile).mtimeMs > statSync(installedMarker).mtimeMs) {
  console.log('Installing packages. This needs an internet connection and takes a minute or two.')
  const npmCli = process.env.npm_execpath
  const install = npmCli?.endsWith('.js')
    ? spawnSync(process.execPath, [npmCli, 'install'], { cwd: root, stdio: 'inherit' })
    : spawnSync('npm', ['install'], { cwd: root, stdio: 'inherit', shell: isWindows })
  if (install.status !== 0) fail('npm install failed. Check the messages above, then try again.')
}

// 3. Both ports must be free.
function portInUse(port) {
  const tryHost = (host) =>
    new Promise((resolve) => {
      const socket = net.connect({ port, host })
      socket.setTimeout(500)
      socket.once('connect', () => (socket.destroy(), resolve(true)))
      socket.once('timeout', () => (socket.destroy(), resolve(false)))
      socket.once('error', () => resolve(false))
    })
  return Promise.all([tryHost('127.0.0.1'), tryHost('::1')]).then((results) => results.some(Boolean))
}
for (const [port, what] of [
  [API_PORT, 'backend'],
  [WEB_PORT, 'frontend'],
]) {
  if (await portInUse(port)) {
    fail(
      `Port ${port} is already in use, so the ${what} can't start. Close the program using it (it may be another copy of Accountable) and try again.`,
    )
  }
}

// 4. Start both servers, each in its own process group so Ctrl+C can stop everything they start.
const children = []
let stopping = false

function start(name, command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: !isWindows,
  })
  child.on('error', (error) => {
    if (!stopping) stop(1, `The ${name} couldn't start: ${error.message}`)
  })
  child.on('exit', (code) => {
    if (!stopping) stop(1, `The ${name} stopped unexpectedly (exit code ${code}). Check the messages above.`)
  })
  children.push(child)
}

function kill(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  try {
    if (isWindows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else process.kill(-child.pid, 'SIGTERM')
  } catch {
    // Already gone.
  }
}

function stop(exitCode, message) {
  if (stopping) return
  stopping = true
  if (message) console.error(`ERROR: ${message}`)
  children.forEach(kill)
  const exitWhenStopped = () => {
    if (children.every((c) => c.exitCode !== null || c.signalCode !== null)) process.exit(exitCode)
  }
  children.forEach((c) => c.once('exit', exitWhenStopped))
  exitWhenStopped()
  setTimeout(() => process.exit(exitCode), 5000).unref()
}

process.on('SIGINT', () => {
  console.log('\nStopping Accountable.')
  stop(0)
})
process.on('SIGTERM', () => stop(0))

start(
  'backend',
  'uv',
  ['run', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', String(API_PORT), '--log-level', 'warning'],
  root,
)
start(
  'frontend',
  process.execPath,
  [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--clearScreen', 'false', '--logLevel', 'warn'],
  join(root, 'frontend'),
)

// 5. Wait until both answer, then print the address and open the browser.
async function waitFor(url) {
  const deadline = Date.now() + STARTUP_LIMIT_MS
  while (Date.now() < deadline) {
    if (stopping) return false
    try {
      const response = await fetch(url)
      if (response.ok) return true
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return false
}

if (!(await waitFor(`http://127.0.0.1:${API_PORT}/api/meta`)) || !(await waitFor(APP_URL))) {
  stop(1, "Accountable didn't start in time. Check the messages above.")
} else {
  console.log(`\nAccountable is running at ${APP_URL}`)
  console.log('Press Ctrl+C to stop.\n')
  const opener = isWindows
    ? ['explorer.exe', [APP_URL]]
    : process.platform === 'darwin'
      ? ['open', [APP_URL]]
      : ['xdg-open', [APP_URL]]
  spawn(opener[0], opener[1], { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref()
}
