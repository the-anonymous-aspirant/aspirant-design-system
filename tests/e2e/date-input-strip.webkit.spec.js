// AspDateInput's padding strip on Playwright's WebKit (not iOS Safari). The
// cases and the why: date-input-strip.cases.js (system_3 #13541). A browser is
// chosen per file, so this file holds the WebKit run.
import { test } from '@playwright/test'

import { stripCases } from './date-input-strip.cases.js'

test.use({ browserName: 'webkit' })

stripCases()
