// npm test: runs every suite, even after one fails, so one failure doesn't hide another, and
// exits with an error if any test failed (RUN-3). Node built-ins only, like dev.mjs.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWindows = process.platform === 'win32'

const SUITES = [
  { name: 'Frontend type check and unit tests (Vitest)', script: 'test:frontend' },
  { name: 'Backend unit tests (pytest)', script: 'test:backend' },
  { name: 'End-to-end tests (Playwright, Chrome)', script: 'test:e2e' },
]

/** Runs one npm script with its output shown as it happens; true when it passed. */
function run(script) {
  const npmCli = process.env.npm_execpath
  const result = npmCli?.endsWith('.js')
    ? spawnSync(process.execPath, [npmCli, 'run', script], { cwd: root, stdio: 'inherit' })
    : spawnSync('npm', ['run', script], { cwd: root, stdio: 'inherit', shell: isWindows })
  return result.status === 0
}

const results = SUITES.map((suite) => {
  console.log(`\n=== ${suite.name} ===\n`)
  return { ...suite, passed: run(suite.script) }
})

console.log('\n=== Summary ===')
for (const result of results) console.log(`${result.passed ? 'PASSED' : 'FAILED'}  ${result.name}`)
const failed = results.filter((result) => !result.passed)
if (failed.length) {
  console.log(`\nERROR: ${failed.length} of ${results.length} suites failed. See the messages above.`)
  process.exit(1)
}
console.log('\nOK: every test passed.')
