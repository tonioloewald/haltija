/**
 * The selection bar's Copy button puts what you selected on the clipboard: its text, and a
 * schematic of the viewport with the selection outlined. Most agents are not in a haltija tab, so
 * the clipboard is how a selection reaches them. Selecting alone leaves the clipboard alone.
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

// Chromium alone lets a test grant clipboard access; the feature itself is not Chromium-specific.
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

async function injectWidget(page: Page) {
  // A localhost page is a secure context, which the clipboard API requires.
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
  await page.waitForSelector('haltija-dev', { state: 'attached' })
}

/** A fixed button on a blank page, so the drag rectangle is known. */
async function addTarget(page: Page) {
  await page.evaluate(() => {
    for (const el of [...document.body.children]) if (el.tagName !== 'HALTIJA-DEV') el.remove()
    const b = document.createElement('button')
    b.textContent = 'Launch the rocket'
    b.style.cssText = 'position: fixed; left: 100px; top: 100px; width: 200px; height: 40px;'
    document.body.appendChild(b)
  })
}

async function dragSelect(page: Page) {
  await page.evaluate(() => {
    const widget = document.querySelector('haltija-dev') as HTMLElement
    ;(widget.shadowRoot!.querySelector('[data-action="select"]') as HTMLElement).click()
  })
  await page.mouse.move(80, 80)
  await page.mouse.down()
  await page.mouse.move(200, 120, { steps: 4 })
  await page.mouse.move(320, 160, { steps: 4 })
  await page.mouse.up()
}

test('Copy puts the text and a schematic with the selection outlined on the clipboard', async ({ page }) => {
  await injectWidget(page)
  await addTarget(page)
  await dragSelect(page)

  const copy = page.locator('.haltija-selection-copy')
  await copy.click()
  await expect(copy).toHaveText('📋 Copied', { timeout: 5000 })
  expect(await copy.getAttribute('title')).toContain('schematic')

  const clip = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const text = await (await item.getType('text/plain')).text()
    const bitmap = await createImageBitmap(await item.getType('image/png'))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    const px = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data
    // The outline's stroke, #6366f1.
    let outline = 0
    for (let i = 0; i < px.length; i += 4) {
      if (Math.abs(px[i] - 0x63) < 8 && Math.abs(px[i + 1] - 0x66) < 8 && Math.abs(px[i + 2] - 0xf1) < 8) outline++
    }
    return { types: item.types, text, width: bitmap.width, height: bitmap.height, outline, viewport: innerWidth }
  })

  expect(clip.types).toEqual(expect.arrayContaining(['text/plain', 'image/png']))
  expect(clip.text).toContain('Launch the rocket')
  expect(clip.text).toMatch(/\(ref:\d+\)/)
  expect(clip.width).toBeGreaterThanOrEqual(clip.viewport)
  // A dashed 3px stroke around a 240x80 rectangle is several hundred pixels; the drawn boxes use
  // other colours, so this counts the outline.
  expect(clip.outline).toBeGreaterThan(300)
})

test('control: a page that cannot write to the clipboard says it was not copied', async ({ page }) => {
  await injectWidget(page)
  await addTarget(page)
  await page.evaluate(() => {
    const reject = () => Promise.reject(new DOMException('denied', 'NotAllowedError'))
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: reject, writeText: reject } })
  })
  await dragSelect(page)
  const copy = page.locator('.haltija-selection-copy')
  await copy.click()
  await expect(copy).toHaveText('📋 Not copied', { timeout: 5000 })
})

test('selecting without clicking Copy leaves the clipboard alone', async ({ page }) => {
  await injectWidget(page)
  await addTarget(page)
  await page.evaluate(() => navigator.clipboard.writeText('what the user had'))
  await dragSelect(page)
  await expect(page.locator('.haltija-selection-copy')).toHaveText('📋 Copy')
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('what the user had')
})
