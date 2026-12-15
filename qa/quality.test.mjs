import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

const root = resolve(import.meta.dirname, '..')
const routes = [
  ['/', 'Good morning, Adesuwa'], ['/calendar', 'Academic calendar'], ['/admissions', 'Admissions'],
  ['/students', 'Students'], ['/students/CHU-24-0381', 'Amara Okafor'], ['/academics', 'Academic structure'], ['/registration', 'Course registration analytics'],
  ['/teaching', 'Teaching & learning'], ['/attendance', 'Class attendance'], ['/examinations', 'Examinations'],
  ['/results', 'Results & transcripts'], ['/save', 'Good morning, Adesuwa'], ['/deferments', 'Deferment requests'],
  ['/counselling', 'Guidance & counselling'], ['/office-hours', 'Office hours'], ['/simulations', 'Good morning, Adesuwa'],
  ['/finance', 'Finance'], ['/finance/transaction/CHU-24-0381', 'Transaction details'], ['/library', 'E-Library'], ['/campus-services', 'Overview'],
  ['/hr', 'Human resources'], ['/research', 'Research'], ['/quality', 'Quality & accreditation'],
  ['/communication', 'Announcements'], ['/reports', 'Reports & analytics'], ['/reports/saved/RPT-017', 'Fee collection summary'], ['/administration', 'Administration'],
  ['/admissions/application/APP-26-01834', 'Mariam Yusuf'],
  ['/ai', 'AI assistants'],
  ['/student/login', 'Sign in to CESMAS'], ['/student/forgot-password', 'Forgot password?'],
  ['/institution/forgot-password', 'Forgot password?'],
]

let server
let chrome
let socket
let profile
let baseUrl
let commandId = 0
const pending = new Map()
const browserErrors = []
const browserConsoleErrors = []

function findChrome() {
  const candidates = [process.env.CHROME_PATH]
  if (process.platform === 'win32') candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  )
  else if (process.platform === 'darwin') candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  else candidates.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser')
  return candidates.find(Boolean)
}

function send(method, params = {}) {
  const id = ++commandId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((resolvePromise, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)) }, 10_000)
    pending.set(id, { resolve: (value) => { clearTimeout(timer); resolvePromise(value) }, reject: (error) => { clearTimeout(timer); reject(error) } })
  })
}

async function evaluate(expression) {
  const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text ?? 'Browser expression failed')
  return response.result?.value
}

async function waitFor(expression, message) {
  const start = Date.now()
  while (Date.now() - start < 12_000) {
    if (await evaluate(expression)) return
    await delay(100)
  }
  throw new Error(`Timed out waiting for ${message}`)
}

async function visit(path) {
  await send('Page.navigate', { url: `${baseUrl}${path}` })
  await waitFor('document.querySelector("h1")?.innerText.length > 0', `heading at ${path}`)
}

async function clickButton(label) {
  const clicked = await evaluate(`(() => { const button = [...document.querySelectorAll('button')].filter((item) => item.innerText.trim() === ${JSON.stringify(label)}).at(-1); if (!button) return false; button.click(); return true })()`)
  assert.equal(clicked, true, `Expected button â€œ${label}â€`)
}

async function fill(selector, value) {
  const found = await evaluate(`(() => { const input = document.querySelector(${JSON.stringify(selector)}); if (!input) return false; const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set; setter?.call(input, ${JSON.stringify(value)}); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); return true })()`)
  assert.equal(found, true, `Expected input ${selector}`)
}

async function buttonTextExists(label) {
  return evaluate(`[...document.querySelectorAll('button')].some((item) => item.innerText.trim() === ${JSON.stringify(label)})`)
}

async function pressKey(key, code, windowsVirtualKeyCode, modifiers = 0) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, modifiers })
  if (key === 'Enter') await send('Input.dispatchKeyEvent', { type: 'char', key, code, text: '\r', windowsVirtualKeyCode, modifiers })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode, modifiers })
}

before(async () => {
  const browserPath = findChrome()
  assert.ok(browserPath, 'Chrome or Edge is required for the browser QA suite (set CHROME_PATH)')

  const port = 4179
  baseUrl = `http://127.0.0.1:${port}`
  const hasProductionBuild = existsSync(resolve(root, 'dist/index.html'))
  const viteArgs = hasProductionBuild
    ? ['preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']
    : ['--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock']
  server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), ...viteArgs], { cwd: root, stdio: 'ignore' })
  const serverReady = Date.now()
  let ready = false
  while (Date.now() - serverReady < 15_000) {
    try { ready = (await fetch(baseUrl)).ok; if (ready) break } catch { /* wait for Vite */ }
    await delay(100)
  }
  assert.ok(ready, 'Vite dev server did not become ready')

  profile = await mkdtemp(join(tmpdir(), 'cephas-qa-'))
  chrome = spawn(browserPath, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-dev-shm-usage', '--no-sandbox', '--remote-allow-origins=*', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
  let endpoint
  const chromeReady = Date.now()
  while (Date.now() - chromeReady < 15_000) {
    try {
      const content = await readFile(join(profile, 'DevToolsActivePort'), 'utf8')
      const [debugPort] = content.trim().split(/\r?\n/)
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
      endpoint = targets.find((target) => target.type === 'page')?.webSocketDebuggerUrl
      if (endpoint) break
    } catch { /* wait for the browser debug endpoint */ }
    await delay(100)
  }
  assert.ok(endpoint, 'Headless browser did not expose a DevTools page')
  socket = new WebSocket(endpoint)
  await new Promise((resolvePromise, reject) => {
    socket.addEventListener('open', resolvePromise, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.exceptionThrown') browserErrors.push(message.params.exceptionDetails.text)
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') browserConsoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') browserConsoleErrors.push(message.params.entry.text)
    if (!message.id) return
    const request = pending.get(message.id)
    if (!request) return
    pending.delete(message.id)
    if (message.error) request.reject(new Error(message.error.message))
    else request.resolve(message.result)
  })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Log.enable')
  await visit('/')
})

after(async () => {
  socket?.close()
  chrome?.kill()
  server?.kill()
  for (const child of [chrome, server]) {
    if (child && child.exitCode === null) await Promise.race([new Promise((resolvePromise) => child.once('exit', resolvePromise)), delay(5_000)])
  }
  if (profile) {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      try { await rm(profile, { recursive: true, force: true }); break }
      catch (error) { if (attempt === 9) throw error; await delay(200) }
    }
  }
})

test('all app routes render their expected page after direct navigation', async () => {
  for (const [path, heading] of routes) {
    await visit(path)
    const actual = await evaluate('document.querySelector("h1")?.innerText.trim()')
    assert.equal(actual, heading, `${path} should render ${heading}`)
  }
  assert.deepEqual(browserErrors, [], 'The browser should not report uncaught JavaScript errors')
  assert.deepEqual(browserConsoleErrors, [], 'The browser console should not report errors while navigating')
})

test('institution sign-in only asks for administrator email and password', async () => {
  await visit('/institution/login')
  await waitFor('document.querySelector("h1")?.innerText.trim() === "Welcome back"', 'institution sign-in page')
  assert.equal(await evaluate('Array.from(document.querySelectorAll("form label")).some((label) => /workspace url|institution slug/i.test(label.innerText))'), false)
  assert.equal(await evaluate('document.querySelectorAll("form input[type=email], form input[type=password]").length'), 2)
})

test('password recovery pages match each account type and expose reset controls', async () => {
  await visit('/student/forgot-password')
  assert.equal(await evaluate('document.querySelector("form input[type=email]") !== null'), true)
  assert.equal(await evaluate('document.body.innerText.includes("STUDENT ACCESS")'), true)
  await visit('/institution/forgot-password')
  assert.equal(await evaluate('document.querySelector("form input[type=email]") !== null'), true)
  assert.equal(await evaluate('document.body.innerText.includes("INSTITUTION PORTAL")'), true)
  await visit('/student/login')
  assert.equal(await evaluate('document.querySelector("a[href=\\"/student/forgot-password\\"]")?.innerText.includes("Reset it")'), true)
  await visit('/institution/login')
  assert.equal(await evaluate('document.querySelector("a[href=\\"/institution/forgot-password\\"]")?.innerText'), 'Forgot password?')
})

test('applicant registration confirms passwords and previews each password field', async () => {
  await visit('/applicant/register')
  assert.equal(await evaluate('document.querySelectorAll("input[autocomplete=new-password]").length'), 2)
  assert.equal(await evaluate('document.body.innerText.includes("Confirm password")'), true)
  await evaluate(`(() => {
    const first = document.querySelectorAll('input[autocomplete="new-password"]')[0]
    const second = document.querySelectorAll('input[autocomplete="new-password"]')[1]
    for (const [input, value] of [[first, 'first-password'], [second, 'different-password']]) {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set
      setter?.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })()`)
  await clickButton('Create account')
  assert.equal(await evaluate('document.querySelector("[role=alert]")?.innerText'), 'Passwords do not match.')
  await evaluate('document.querySelector("button[aria-label=\\"Show password\\"]")?.click()')
  assert.equal(await evaluate('document.querySelectorAll("input[autocomplete=new-password]")[0]?.type'), 'text')
  await evaluate('document.querySelector("button[aria-label=\\"Show confirm password\\"]")?.click()')
  assert.equal(await evaluate('document.querySelectorAll("input[autocomplete=new-password]")[1]?.type'), 'text')
})

test('legacy student dashboard route sends accounts through student sign in', async () => {
  await evaluate('localStorage.removeItem("cesmas.auth.v1"); sessionStorage.removeItem("cesmas.auth.session.v1")')
  await evaluate('localStorage.removeItem("cesmas.applicant.auth.v1")')
  await visit('/student/dashboard')
  assert.equal(await evaluate('document.querySelector("h1")?.innerText.trim()'), 'Sign in to CESMAS')
  assert.equal(await evaluate('location.pathname'), '/student/login')
})

test('profile settings opens as a full page rather than a dialog', async () => {
  await visit('/settings/profile')
  await waitFor('document.querySelector("h1")?.innerText.trim() === "Profile settings"', 'profile settings page')
  assert.equal(await evaluate('document.querySelector("h1")?.innerText.trim()'), 'Profile settings')
  assert.equal(await evaluate('document.querySelector(".profile-settings-page") !== null'), true)
  assert.equal(await evaluate('document.querySelector(".modal-backdrop") === null'), true)
})

test('academic structure presents unit, department, and programme relationships as a hierarchy', async () => {
  await evaluate(`(() => {
    localStorage.clear()
    localStorage.setItem('cesmas.academic-structure.v1', JSON.stringify({
      units: [{ id: 'unit-1', name: 'Faculty of Science', type: 'Faculty' }],
      departments: [{ id: 'department-1', name: 'Department of Computing', unitId: 'unit-1' }],
      programmes: [{ id: 'programme-1', name: 'Computer Science', departmentId: 'department-1' }],
      tutorAssignments: [],
    }))
  })()`)
  await visit('/academics')
  await waitFor('document.querySelector(".academic-tree-row.programme") !== null', 'academic hierarchy')
  assert.equal(await evaluate('document.querySelector(".academic-tree-branch.unit .academic-tree-branch.department .academic-tree-row.programme")?.innerText.includes("Computer Science")'), true)
  assert.equal(await evaluate('document.querySelectorAll(".academic-edit-button").length'), 3)
})

test('development role switcher changes dashboards, navigation, and direct route access', async () => {
  await visit('/')
  assert.equal(await evaluate('document.querySelector("h1")?.innerText.trim()'), 'Good morning, Adesuwa', 'institution administrator should retain the institution overview')

  await fill('select[aria-label="Preview role"]', 'Student')
  await waitFor('document.querySelector("h1")?.innerText.includes("My learning dashboard")', 'student dashboard')
  const studentLinks = await evaluate('Array.from(document.querySelectorAll(".nav-link")).map((link) => link.getAttribute("href"))')
  assert.ok(studentLinks.includes('/registration'), 'student navigation should include registration')
  assert.ok(!studentLinks.includes('/finance'), 'student navigation should hide finance')
  await evaluate('history.pushState({}, "", "/administration"); window.dispatchEvent(new PopStateEvent("popstate"))')
  await waitFor('document.querySelector("h1")?.innerText.includes("This workspace is not available for this role")', 'restricted administration route')
  assert.equal(await evaluate('document.querySelector("h1")?.innerText.trim()'), 'This workspace is not available for this role', 'direct navigation should enforce role access')

  await visit('/')
  await fill('select[aria-label="Preview role"]', 'Registrar')
  await waitFor('document.querySelector("h1")?.innerText.includes("Registrar overview")', 'registrar dashboard')
  const registrarLinks = await evaluate('Array.from(document.querySelectorAll(".nav-link")).map((link) => link.getAttribute("href"))')
  assert.ok(registrarLinks.includes('/admissions'), 'registrar navigation should include admissions')
  assert.ok(!registrarLinks.includes('/save'), 'registrar navigation should hide student savings')

  await fill('select[aria-label="Preview role"]', 'Bursar')
  await waitFor('document.querySelector("h1")?.innerText.includes("Finance dashboard")', 'Bursar dashboard')
  assert.equal(await evaluate('document.body.innerText.includes("Collection progress")'), true, 'Bursar dashboard should show collection progress')
  const bursarLinks = await evaluate('Array.from(document.querySelectorAll(".nav-link")).map((link) => link.getAttribute("href"))')
  assert.ok(bursarLinks.includes('/finance'), 'Bursar navigation should include finance')
  assert.ok(!bursarLinks.includes('/students'), 'Bursar navigation should hide student records')

  await fill('select[aria-label="Preview role"]', 'Institution Administrator')
  await waitFor('document.querySelector("h1")?.innerText.includes("Good morning, Adesuwa")', 'administrator dashboard restoration')
})

test('desktop sidebar can be collapsed and expanded with an accessible toggle', async () => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
  await visit('/')
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#app-sidebar")).width'), '248px', 'sidebar should start expanded on desktop')
  await evaluate('document.querySelector(".sidebar-collapse").click()')
  await waitFor('document.querySelector("#app-sidebar").classList.contains("collapsed")', 'sidebar collapse')
  await waitFor('getComputedStyle(document.querySelector("#app-sidebar")).width === "72px"', 'sidebar width transition to finish')
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#app-sidebar")).width'), '72px', 'collapsed sidebar should retain an icon rail')
  assert.equal(await evaluate('document.querySelector(".sidebar-collapse")?.getAttribute("aria-expanded")'), 'false', 'expanded state should be announced to assistive technology')
  assert.equal(await evaluate('document.querySelector(".sidebar-collapse")?.getAttribute("aria-label")'), 'Expand sidebar', 'toggle should announce its next action')
  await evaluate('document.querySelector(".sidebar-collapse").click()')
  await waitFor('!document.querySelector("#app-sidebar").classList.contains("collapsed")', 'sidebar expansion')
  await waitFor('getComputedStyle(document.querySelector("#app-sidebar")).width === "248px"', 'sidebar expansion transition to finish')
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#app-sidebar")).width'), '248px', 'expanded sidebar should restore its full width')
  await send('Emulation.clearDeviceMetricsOverride')
})

test('global search finds records, supports keyboard selection, and respects role access', async () => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
  await visit('/')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".global-search-mobile-trigger")).display'), 'none', 'desktop should show only the search field')
  await pressKey('k', 'KeyK', 75, 2)
  await waitFor('document.activeElement?.getAttribute("aria-label") === "Search anything"', 'keyboard opening global search')
  await fill('input[aria-label="Search anything"]', 'Amara Okafor')
  await waitFor('document.querySelectorAll(".global-search-result").length > 0', 'search results for a student record')
  assert.equal(await evaluate('document.querySelector(".global-search-result")?.innerText.includes("CHU/24/0381")'), true, 'student match should include the matching student ID')
  await pressKey('Enter', 'Enter', 13)
  await waitFor('window.location.pathname === "/students/CHU-24-0381"', 'keyboard opening the selected student')
  await waitFor('document.querySelector("h1")?.innerText === "Amara Okafor"', 'student profile content after search navigation')
  assert.equal(await evaluate('document.querySelector("h1")?.innerText'), 'Amara Okafor', 'search selection should open the student profile')

  await visit('/')
  await fill('select[aria-label="Preview role"]', 'Student')
  await pressKey('k', 'KeyK', 75, 2)
  await waitFor('document.activeElement?.getAttribute("aria-label") === "Search anything"', 'student role search focus')
  await fill('input[aria-label="Search anything"]', 'Finance')
  await waitFor('document.body.innerText.includes("No results found")', 'role-filtered finance search')
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".global-search-result")).some((item) => item.innerText.includes("Finance"))'), false, 'student search should not show restricted finance results')

  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true })
  await visit('/')
  await evaluate('document.querySelector(".global-search-mobile-trigger")?.click()')
  await waitFor('document.querySelector(".global-search").classList.contains("is-open") && getComputedStyle(document.querySelector(".global-search-field input")).display !== "none"', 'mobile search opening')
  await fill('input[aria-label="Search anything"]', 'Calendar')
  assert.equal(await evaluate('document.querySelectorAll(".global-search-result").length > 0'), true, 'mobile search should return results')
  await send('Emulation.clearDeviceMetricsOverride')
})

test('student, admissions, finance, and administration flows update their local records', async () => {
  await visit('/students')
  await clickButton('Add student')
  await fill('input[placeholder="e.g. Adaobi Okeke"]', 'QA Student')
  await clickButton('Create student')
  await waitFor('document.body.innerText.includes("QA Student")', 'new student record')

  await visit('/admissions')
  await clickButton('Add applicant')
  await fill('input[placeholder="e.g. Adaobi Okeke"]', 'QA Applicant')
  await clickButton('Add applicant')
  await waitFor('document.body.innerText.includes("QA Applicant")', 'new applicant record')

  await visit('/finance')
  await clickButton('Create invoice')
  await fill('input[placeholder="e.g. Amara Okafor"]', 'QA Student')
  await fill('input[placeholder="e.g. 250000"]', '25000')
  await clickButton('Add invoice')
  await waitFor('document.body.innerText.includes("INV-")', 'new sample invoice')

  await visit('/administration')
  await clickButton('Add user')
  await fill('input[placeholder="e.g. Adaobi Okeke"]', 'QA Administrator')
  await fill('input[placeholder="name@institution.edu.ng"]', 'qa@cephas.edu.ng')
  await clickButton('Add user')
  await waitFor('document.body.innerText.includes("QA Administrator")', 'new user record')

  await clickButton('Roles & permissions')
  const permissionLabel = 'Create Finance permission for Finance Officer'
  const permissionBefore = await evaluate(`document.querySelector('input[aria-label="${permissionLabel}"]')?.checked`)
  assert.equal(typeof permissionBefore, 'boolean', 'role matrix should expose the selected workspace permission')
  await evaluate(`document.querySelector('input[aria-label="${permissionLabel}"]').click()`)
  assert.equal(await evaluate(`document.querySelector('input[aria-label="${permissionLabel}"]').checked`), !permissionBefore, 'permission toggles should update only the selected matrix cell')

  await clickButton('Settings')
  await fill('.settings-grid input', 'QA Campus')
  await clickButton('Save settings')
  await waitFor('document.querySelector(".admin-footer")?.innerText.includes("QA Campus")', 'saved institution settings')

  await clickButton('Audit log')
  await waitFor('document.body.innerText.includes("Created user account")', 'user creation audit event')
  await waitFor('document.body.innerText.includes("Updated institution settings")', 'settings audit event')
})

test('student view action opens a full record page and edit returns to the directory form', async () => {
  await visit('/students')
  await evaluate('document.querySelector(".row-actions .icon-button")?.click()')
  await waitFor('document.querySelector("h1")?.innerText.includes("Amara Okafor")', 'student detail page')
  assert.equal(await evaluate('window.location.pathname'), '/students/CHU-24-0381', 'view action should navigate to a student-specific page')
  assert.equal(await evaluate('document.querySelector(".student-profile-banner") !== null'), true, 'student page should show an identity overview')
  assert.equal(await evaluate('document.body.innerText.includes("Personal information") && document.body.innerText.includes("Academic information") && document.body.innerText.includes("Emergency contact")'), true, 'student page should include detailed information sections')
  assert.equal(await evaluate('document.querySelector("[role=dialog]") === null'), true, 'student details should be a page, not a modal')
  await clickButton('Edit record')
  await waitFor('window.location.pathname === "/students" && document.querySelector("[role=dialog]") !== null', 'student edit form from detail page')
  assert.equal(await evaluate('document.querySelector(".modal input")?.value'), 'Amara Okafor', 'edit form should be prefilled with the viewed student')
  await clickButton('Cancel')
})

test('admission and finance view actions open full detail pages', async () => {
  await visit('/admissions')
  await evaluate('document.querySelector(".table-scroll .icon-button")?.click()')
  await waitFor('document.querySelector("h1")?.innerText.includes("Mariam Yusuf")', 'admission application detail page')
  assert.equal(await evaluate('document.body.innerText.includes("Document checklist") && document.body.innerText.includes("Review progress")'), true, 'application detail page should show screening information')
  assert.equal(await evaluate('document.querySelector("[role=dialog]") === null'), true, 'application details should not be shown in a modal')

  await visit('/finance')
  await evaluate('document.querySelector(".table-scroll .icon-button")?.click()')
  await waitFor('document.querySelector("h1")?.innerText.includes("Transaction details")', 'payment transaction detail page')
  assert.equal(await evaluate('document.body.innerText.includes("Payment breakdown") && document.body.innerText.includes("Ledger entry")'), true, 'transaction detail page should show payment and reconciliation detail')
  assert.equal(await evaluate('document.querySelector("[role=dialog]") === null'), true, 'transaction details should not be shown in a modal')
})

test('CephasSave, simulations, and report controls perform their local workflows', async () => {
  await visit('/save')
  await clickButton('Add savings')
  await fill('input[placeholder="e.g. 25000"]', '1000')
  await clickButton('Add contribution')
  await waitFor('document.querySelector(".save-balance h2")?.innerText.includes("483,000")', 'updated CephasSave balance')
  await clickButton('Request withdrawal')
  await fill('input[placeholder="e.g. 25000"]', '1000')
  await clickButton('Request withdrawal')
  assert.equal(await evaluate('document.querySelector(".save-balance h2")?.innerText.includes("483,000")'), true, 'pending withdrawals must not reduce the available balance')

  await visit('/simulations')
  await fill('select[aria-label="Filter simulations by subject"]', 'Nursing')
  assert.equal(await evaluate('document.querySelectorAll(".simulation-card").length'), 1, 'subject filter should narrow the simulations')
  await clickButton('Start simulation')
  await clickButton('Complete simulation')
  assert.equal(await buttonTextExists('Review feedback'), true, 'completed simulations should offer feedback review')

  await visit('/reports')
  await clickButton('Finance')
  await waitFor('document.querySelector(".report-chart-card h2")?.innerText.includes("Finance")', 'finance analytics view')
  await fill('.report-session select', '2025/2026')
  await clickButton('Generate report')
  await waitFor('document.body.innerText.includes("Finance report")', 'generated report record')
})

test('record modules expose working details, edits, deletes, and pagers', async () => {
  await visit('/calendar')
  const openedRecord = await evaluate('(() => { const button = document.querySelector(\'button[aria-label="View Course registration closes"]\'); button?.click(); return Boolean(button) })()')
  assert.equal(openedRecord, true, 'workspace records should open a detail view')
  await waitFor('document.querySelector(".record-details")?.innerText.includes("CAL-128")', 'workspace record details')
  await evaluate('document.querySelector(\'button[aria-label="Close dialog"]\')?.click()')
  await evaluate('document.querySelector(\'button[aria-label="Edit Course registration closes"]\')?.click()')
  await fill('input[placeholder="Enter calendar event name"]', 'Course registration deadline')
  await clickButton('Save changes')
  await waitFor('document.body.innerText.includes("Course registration deadline")', 'updated workspace record')
  await evaluate('window.confirm = () => true')
  await evaluate('document.querySelector(\'button[aria-label="Delete Course registration deadline"]\')?.click()')
  await clickButton('Delete record')
  await waitFor('!document.body.innerText.includes("Course registration deadline")', 'deleted workspace record')

  await visit('/admissions')
  await clickButton('Next')
  assert.equal(await evaluate('document.querySelector(".pagination span")?.innerText.includes("6 of 6 applications")'), true, 'admissions should page through its sample applications')
  await visit('/finance')
  await clickButton('Next')
  assert.equal(await evaluate('document.querySelector(".pagination span")?.innerText.includes("8 of 8 transactions")'), true, 'finance should page through its sample transactions')

  await visit('/reports')
  await fill('input[aria-label="Search saved reports"]', 'Fee collection')
  await evaluate('document.querySelector(\'button[aria-label="View Fee collection summary"]\')?.click()')
  await waitFor('document.querySelector("h1")?.innerText.includes("Fee collection summary")', 'saved report detail page')
  assert.equal(await evaluate('document.querySelector(".saved-report-meta") !== null && document.querySelector(".saved-report-chart svg.recharts-surface") !== null'), true, 'saved report page should show report metadata and chart')
})

test('dialogs, dropdowns, and mobile navigation support keyboard and outside-click dismissal', async () => {
  await visit('/calendar')
  const opened = await evaluate('(() => { const trigger = document.querySelector(\'button[aria-label="View Course registration closes"]\'); trigger?.focus(); trigger?.click(); return Boolean(trigger) })()')
  assert.equal(opened, true, 'keyboard test should open a workspace detail dialog')
  await waitFor('document.activeElement?.closest("[role=dialog]") !== null', 'focus entering the dialog')
  await pressKey('Tab', 'Tab', 9)
  assert.equal(await evaluate('document.activeElement?.closest("[role=dialog]") !== null'), true, 'Tab should stay inside a modal')
  await pressKey('Escape', 'Escape', 27)
  await waitFor('document.querySelector("[role=dialog]") === null', 'Escape closing the dialog')
  assert.equal(await evaluate('document.activeElement?.getAttribute("aria-label") === "View Course registration closes"'), true, 'closing a dialog should restore focus to its opener')

  await evaluate('document.querySelector(\'button[aria-label="Notifications"]\')?.click()')
  assert.equal(await evaluate('document.querySelector("#notification-menu") !== null'), true, 'notification dropdown should open')
  await evaluate('document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))')
  await waitFor('document.querySelector("#notification-menu") === null', 'outside click closing notifications')

  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true })
  await visit('/')
  await evaluate('document.querySelector(\'button[aria-label="Open navigation"]\')?.focus()')
  await pressKey('Enter', 'Enter', 13)
  await waitFor('document.querySelector(\'button[aria-label="Open navigation"]\')?.getAttribute("aria-expanded") === "true"', 'keyboard opening the mobile navigation')
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#app-sidebar")).visibility'), 'visible', 'open mobile navigation should become visible')
  await pressKey('Escape', 'Escape', 27)
  await waitFor('document.querySelector(\'button[aria-label="Open navigation"]\')?.getAttribute("aria-expanded") === "false"', 'Escape closing the mobile navigation')
  await send('Emulation.clearDeviceMetricsOverride')
})

test('dashboard and report charts render with their data labels', async () => {
  await visit('/')
  await waitFor('document.querySelector(".enrollment-card svg.recharts-surface") !== null', 'dashboard enrollment chart')
  assert.equal(await evaluate('document.querySelectorAll(".enrollment-card .recharts-cartesian-axis-tick-value").length > 0'), true, 'dashboard chart should expose axis labels')
  await visit('/reports')
  await waitFor('document.querySelector(".report-chart-card svg.recharts-surface") !== null', 'report chart')
  await clickButton('Finance')
  await waitFor('document.querySelector(".report-chart-card h2")?.innerText.includes("Finance")', 'finance chart data')
})

test('directory search, filters, and invalid form submissions show useful states', async () => {
  await visit('/students')
  await fill('input[aria-label="Search students"]', 'Zainab')
  assert.equal(await evaluate('document.querySelectorAll(".directory tbody tr").length'), 1, 'student search should narrow the directory')
  await fill('select[aria-label="Filter students by status"]', 'On leave')
  assert.equal(await evaluate('document.querySelectorAll(".directory tbody tr").length'), 0, 'a nonmatching student filter should show no results')
  assert.equal(await evaluate('document.querySelector(".directory .empty") !== null'), true, 'empty results should have a clear message')
  await clickButton('Add student')
  await clickButton('Create student')
  await waitFor('document.body.innerText.includes("Enter a valid student name")', 'student form validation')
  assert.equal(await evaluate('document.querySelector("[role=dialog]") !== null'), true, 'invalid forms should remain open for correction')

  await visit('/admissions')
  await fill('input[aria-label="Search applicants"]', 'Mariam Yusuf')
  assert.equal(await evaluate('document.querySelectorAll(".directory tbody tr").length'), 1, 'applicant search should narrow the directory')
  await fill('select[aria-label="Filter applications by status"]', 'Offer issued')
  assert.equal(await evaluate('document.querySelectorAll(".directory tbody tr").length'), 0, 'application status filter should combine with search')
  await clickButton('Add applicant')
  await clickButton('Add applicant')
  await waitFor('document.body.innerText.includes("Enter a valid applicant name")', 'admissions form validation')

  await visit('/finance')
  await clickButton('Create invoice')
  await clickButton('Add invoice')
  await waitFor('document.body.innerText.includes("Enter a student name")', 'invoice form validation')
  await fill('input[aria-label="Search payments"]', 'CHU/23/0720')
  assert.equal(await evaluate('document.querySelectorAll(".full-transactions tbody tr").length'), 1, 'payment search should match student references')
})

test('all app routes fit the requested phone, tablet, and desktop viewports without page overflow', async () => {
  const paths = routes.map(([path]) => path)
  for (const width of [320, 375, 768, 1024, 1366, 1440, 1920]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 })
    for (const path of paths) {
      await visit(path)
      const dimensions = await evaluate('({ viewport: window.innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth })')
      assert.ok(dimensions.document <= dimensions.viewport + 1, `${path} overflows horizontally at ${width}px (${dimensions.document}px)`)
      assert.ok(dimensions.body <= dimensions.viewport + 1, `${path} body overflows horizontally at ${width}px (${dimensions.body}px)`)
      const shell = await evaluate('(() => { const header = document.querySelector(".topbar"); const left = header?.querySelector(".top-left")?.getBoundingClientRect(); const right = header?.querySelector(".top-actions")?.getBoundingClientRect(); return !left || !right || right.left >= left.right })()')
      assert.equal(shell, true, `${path} header controls overlap at ${width}px`)
    }
  }
  await send('Emulation.clearDeviceMetricsOverride')
})

test('Render is configured to build the static output and rewrite SPA routes', async () => {
  const config = await readFile(resolve(root, 'render.yaml'), 'utf8')
  assert.match(config, /runtime:\s*static/)
  assert.match(config, /buildCommand:\s*npm install && npm run build/)
  assert.match(config, /staticPublishPath:\s*dist/)
  assert.match(config, /source:\s*\/\*/)
  assert.match(config, /destination:\s*\/index\.html/)
})
