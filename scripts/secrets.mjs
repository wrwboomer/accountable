// npm run check:secrets: gitleaks over every commit on every branch, then over the files on disk,
// which covers work that isn't committed yet. Found secrets are never printed.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

for (const where of ['git', 'dir']) {
  const result = spawnSync('gitleaks', [where, '.', '--no-banner', '--redact', '--verbose'], {
    cwd: root,
    stdio: 'inherit',
  })
  if (result.error?.code === 'ENOENT') {
    console.error(
      'ERROR: gitleaks is not installed. On a Mac: brew install gitleaks. On Windows: winget install -e --id Gitleaks.Gitleaks',
    )
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}
