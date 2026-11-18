import { spawn } from 'node:child_process'
import { access, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { createBrowserServer } from './browser-server.mjs'

const args = process.argv.slice(2).filter(arg => arg !== '--')
const reduced = args.includes('--reduced')
const scenarios = args.filter(arg => arg !== '--reduced')
if (!scenarios.length) scenarios.push('browser-checks')
for (const name of scenarios) {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid browser scenario: ${name}`)
  await access(new URL(`./${name}.html`, import.meta.url)).catch(() => {
    throw new Error(`Unknown browser scenario: ${name}`)
  })
}

const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  : 'google-chrome')
const abort = new AbortController()
const interrupt = () => { process.exitCode = 130; abort.abort() }
process.on('SIGINT', interrupt)
process.on('SIGTERM', interrupt)

function connect(child) {
  let id = 0
  let buffer = ''
  let disconnected
  const pending = new Map()
  const disconnect = (error) => {
    disconnected = error
    for (const request of pending.values()) request.reject(error)
    pending.clear()
  }
  child.once('error', error => disconnect(new Error(`Could not launch Chrome (${chrome}): ${error.message}`)))
  child.once('exit', code => disconnect(new Error(`Chrome closed during the run (exit ${code})`)))
  child.stdio[3].on('error', disconnect)
  child.stdio[4].on('error', disconnect)
  child.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk
    const messages = buffer.split('\0')
    buffer = messages.pop()
    for (const message of messages) {
      const response = JSON.parse(message)
      const request = pending.get(response.id)
      if (!request) continue
      pending.delete(response.id)
      if (response.error) request.reject(new Error(response.error.message))
      else request.resolve(response.result)
    }
  })
  return async (method, params = {}, sessionId) => {
    abort.signal.throwIfAborted()
    if (disconnected) throw disconnected
    const requestId = ++id
    const timeout = setTimeout(() => pending.get(requestId)?.reject(new Error(`Chrome timed out on ${method}`)), 15000)
    try {
      return await new Promise((resolve, reject) => {
        pending.set(requestId, { resolve, reject })
        child.stdio[3].write(JSON.stringify({ id: requestId, method, params, sessionId }) + '\0')
      })
    } finally {
      clearTimeout(timeout)
      pending.delete(requestId)
    }
  }
}

function readScenario(suite) {
  const status = document.querySelector('#status, #progress')
  if (!status && document.readyState === 'complete') {
    return { result: 'failed', text: 'This page does not report a scenario result', reports: [] }
  }
  const text = status?.textContent.trim() ?? ''
  const state = status?.dataset.state ?? document.body?.dataset.state
  const result = state === 'failed' || /^FAIL\b/.test(text) ? 'failed'
    : state === 'passed' || /^PASS\b/.test(text) || /\bchecks passed$/i.test(text) ? 'passed' : null
  const button = document.querySelector('#run:not([hidden]):not(:disabled), #start:not([hidden]):not(:disabled)')
  const rect = document.readyState === 'complete' && button?.getBoundingClientRect()
  return {
    text, result,
    click: rect?.width && rect.height ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : null,
    reports: suite ? Array.from(document.querySelectorAll('#results > li'), item => item.textContent) : [],
  }
}

async function runScenario(send, url, name) {
  const response = await send('Page.navigate', { url })
  if (response.errorText) throw new Error(response.errorText)
  let clicked = false
  let reported = 0
  let deadline = Date.now() + 150000
  let text = ''
  while (Date.now() < deadline) {
    const report = await send('Runtime.evaluate', {
      expression: `location.href === ${JSON.stringify(url)} && (${readScenario})(${name === 'browser-checks'})`,
      returnByValue: true,
    })
    if (report.exceptionDetails) throw new Error(report.exceptionDetails.exception?.description ?? report.exceptionDetails.text)
    const state = report.result.value
    if (state) {
      text = state.text
      if (state.reports.length > reported) {
        for (const row of state.reports.slice(reported)) console.log(row)
        reported = state.reports.length
        deadline = Date.now() + 155000
      }
      if (state.result) return state
      if (!clicked && state.click) {
        for (const type of ['mousePressed', 'mouseReleased']) {
          await send('Input.dispatchMouseEvent', { type, ...state.click, button: 'left', clickCount: 1 })
        }
        clicked = true
      }
    }
    await delay(150, undefined, { signal: abort.signal })
  }
  return { result: 'failed', text: `No terminal result after 150 s of waiting (${text || 'no status'})` }
}

const profile = await mkdtemp(join(tmpdir(), 'nano-tactic-chrome-'))
let server
let child
let chromeClosed
try {
  server = await createBrowserServer({ port: 0, watch: null })
  await server.listen()
  const { port } = server.httpServer.address()
  child = spawn(chrome, [
    '--headless', '--mute-audio', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--window-size=1280,1000', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })
  chromeClosed = new Promise(resolve => child.once('close', resolve))
  const send = connect(child)
  const { targetInfos } = await send('Target.getTargets')
  const { sessionId } = await send('Target.attachToTarget', { targetId: targetInfos.find(target => target.type === 'page').targetId, flatten: true })
  const page = (method, params) => send(method, params, sessionId)
  await page('Emulation.setFocusEmulationEnabled', { enabled: true })
  await page('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }],
  })
  for (const name of scenarios) {
    const start = performance.now()
    const url = `http://127.0.0.1:${port}/tests/${name}.html${reduced ? '?reduced' : ''}`
    const { result, text } = await runScenario(page, url, name)
    console.log(`${result === 'passed' ? 'PASS' : 'FAIL'} ${name} (${((performance.now() - start) / 1000).toFixed(1)} s) — ${text}`)
    if (result === 'failed') process.exitCode = 1
  }
} catch (error) {
  if (!abort.signal.aborted) {
    console.error(error.message)
    process.exitCode = 1
  }
} finally {
  if (child) child.kill()
  await Promise.all([chromeClosed, server?.close()])
  await rm(profile, { recursive: true, force: true })
  process.removeListener('SIGINT', interrupt)
  process.removeListener('SIGTERM', interrupt)
}
