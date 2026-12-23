/**
 * Typing into an input with no text selection (number, email…) (virta #4561). A number input's
 * value reads "" while its text is not yet a number ("11.", "-"), so appending each character to
 * `value` lost everything typed before: "11.25" became "25".
 */

import { test, expect, type Page } from '@playwright/test'
import { startTestServer, type TestServer } from './playwright-server'

let server: TestServer

test.beforeAll(async () => {
  server = await startTestServer()
})

test.afterAll(async () => {
  await server?.stop()
})

async function injectWidget(page: Page) {
  await page.goto(`${server.serverUrl}/`)
  await page.evaluate(() => {
    document.querySelectorAll('haltija-dev').forEach((w) => w.remove())
    delete (window as any).__haltija_config__
  })
  await page.waitForFunction(() => !!(window as any).DevChannel)
  await page.evaluate(async () => {
    await customElements.whenDefined('haltija-dev')
  })
  await page.evaluate((wsUrl) => {
    const el = (window as any).DevChannel.elementCreator()()
    el.setAttribute('server', wsUrl)
    document.body.appendChild(el)
  }, server.wsUrl)
  for (let i = 0; i < 30; i++) {
    const status = await (await fetch(`${server.serverUrl}/status`)).json()
    if (status.browsers > 0) return
    await page.waitForTimeout(200)
  }
  throw new Error('Browser failed to connect to server')
}

async function addInput(page: Page, type: string) {
  await page.evaluate((type) => {
    document.getElementById('n')?.remove()
    const i = document.createElement('input')
    i.type = type
    i.id = 'n'
    document.body.prepend(i)
  }, type)
}

async function type(body: Record<string, unknown>) {
  const res = await (await fetch(`${server.serverUrl}/type`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ selector: '#n', blur: false, ...body }),
  })).json()
  expect(res.success).toBe(true)
  return res.data ?? res
}

const valueOf = (page: Page) => page.evaluate(() => (document.getElementById('n') as HTMLInputElement).value)

test.describe('typing into a number input (#4561)', () => {
  test('a decimal keeps its integer part', async ({ page }) => {
    await injectWidget(page)
    await addInput(page, 'number')
    await type({ text: '11.25', humanlike: false })
    expect(await valueOf(page)).toBe('11.25')
  })

  test('a negative number keeps its sign', async ({ page }) => {
    await injectWidget(page)
    await addInput(page, 'number')
    await type({ text: '-3.5', humanlike: false })
    expect(await valueOf(page)).toBe('-3.5')
  })

  test('typos and their corrections keep the text, too', async ({ page }) => {
    await injectWidget(page)
    await addInput(page, 'number')
    // typoRate 1: every character with neighbouring keys is mistyped, deleted, then typed. Only
    // letters have neighbours in the table, so the exponent's `e` is the one that gets a typo.
    const res = await type({ text: '2e3', humanlike: true, typoRate: 1, minDelay: 0, maxDelay: 1 })
    expect(res.typos).toBeGreaterThanOrEqual(1)
    expect(await valueOf(page)).toBe('2e3')
  })

  test('typing appends to what the field already holds, and clear starts over', async ({ page }) => {
    await injectWidget(page)
    await addInput(page, 'number')
    await type({ text: '12', humanlike: false })
    await type({ text: '.5', humanlike: false })
    expect(await valueOf(page)).toBe('12.5')
    await type({ text: '7.25', humanlike: false, clear: true })
    expect(await valueOf(page)).toBe('7.25')
  })

  test('control: a text input still types the same text', async ({ page }) => {
    await injectWidget(page)
    await addInput(page, 'text')
    await type({ text: '11.25', humanlike: false })
    expect(await valueOf(page)).toBe('11.25')
  })
})
