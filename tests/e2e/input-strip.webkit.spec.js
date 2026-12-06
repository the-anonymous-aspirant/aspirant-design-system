// The same cases on Playwright's WebKit (system_3 #13547). The repo config
// runs Chromium only, and a browser can only be chosen per file. Playwright's
// WebKit is not iOS Safari, and a real finger is unverified.
import { test } from '@playwright/test'

import { stripCases } from './input-strip.cases.js'

test.use({ browserName: 'webkit' })

stripCases()
