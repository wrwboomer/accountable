// npm run check: secrets, formatting, lint and types, then everything npm test runs (RUN-7).
// npm run check:quick leaves out the end-to-end tests.
import { END_TO_END_TESTS, runSteps, UNIT_TESTS } from './runSteps.mjs'

const CODE_CHECKS = [
  { name: 'Secrets (gitleaks)', script: 'check:secrets' },
  { name: 'Frontend formatting (Prettier)', script: 'check:prettier' },
  { name: 'Frontend lint and complexity (ESLint)', script: 'check:eslint' },
  { name: 'Backend formatting (ruff format)', script: 'check:ruff-format' },
  { name: 'Backend lint and complexity (ruff check)', script: 'check:ruff' },
  { name: 'Backend types (ty)', script: 'check:ty' },
]

const quick = process.argv.includes('--quick')
runSteps([...CODE_CHECKS, ...UNIT_TESTS, ...(quick ? [] : END_TO_END_TESTS)], {
  what: 'checks',
  passed: 'every check passed.',
})
