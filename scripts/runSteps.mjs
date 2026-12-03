// Runs a list of checks for npm test and npm run check: every one, even after one fails, so one
// failure doesn't hide another. Exits with an error if any failed. Node built-ins only, like dev.mjs.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWindows = process.platform === 'win32'

/** Runs one npm script with its output shown as it happens; true when it passed. */
function run(script) {
  const npmCli = process.env.npm_execpath
  const result = npmCli?.endsWith('.js')
    ? spawnSync(process.execPath, [npmCli, 'run', script], { cwd: root, stdio: 'inherit' })
    : spawnSync('npm', ['run', script], { cwd: root, stdio: 'inherit', shell: isWindows })
  return result.status === 0
}

/** The suites npm test runs. */
export const UNIT_TESTS = [
  { name: 'Frontend type check, unit tests and coverage (tsc, Vitest)', script: 'test:frontend' },
  { name: 'Backend unit tests and coverage (pytest)', script: 'test:backend' },
]
export const END_TO_END_TESTS = [{ name: 'End-to-end tests (Playwright, Chrome)', script: 'test:e2e' }]

/** Runs each step's npm script, prints which passed and failed, and exits with an error if any failed. */
export function runSteps(steps, { what, passed }) {
  const results = steps.map((step) => {
    console.log(`\n=== ${step.name} ===\n`)
    return { ...step, passed: run(step.script) }
  })

  console.log('\n=== Summary ===')
  for (const result of results) console.log(`${result.passed ? 'PASSED' : 'FAILED'}  ${result.name}`)
  const failed = results.filter((result) => !result.passed)
  if (failed.length) {
    console.log(`\nERROR: ${failed.length} of ${results.length} ${what} failed. See the messages above.`)
    process.exit(1)
  }
  console.log(`\nOK: ${passed}`)
}
