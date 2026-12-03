// npm test: runs every suite and exits with an error if any test failed (RUN-3).
import { END_TO_END_TESTS, runSteps, UNIT_TESTS } from './runSteps.mjs'

runSteps([...UNIT_TESTS, ...END_TO_END_TESTS], { what: 'suites', passed: 'every test passed.' })
