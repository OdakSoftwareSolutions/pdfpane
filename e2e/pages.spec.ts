import { resolve } from 'node:path'
import { expect, type Locator, type Page, test } from '@playwright/test'

const LONG_PDF = resolve(import.meta.dirname, 'fixtures/long.pdf')
/** Room for the space that a font leaves around its letters. */
const ALIGNMENT_TOLERANCE_PX = 14

const pageAt = (page: Page, number: number, count = 3) =>
  page.getByRole('group', { name: `Page ${number} of ${count}`, exact: true })

async function scrollToPage(page: Page, number: number) {
  await pageAt(page, number).scrollIntoViewIfNeeded()
  await expect(pageAt(page, number).locator('canvas')).toBeVisible()
}

async function openLongPdf(page: Page) {
  await page.route('**/files/long.pdf', (route) =>
    route.fulfill({ path: LONG_PDF, contentType: 'application/pdf' }),
  )
  await page.goto('/')
  await page.getByLabel('PDF address').fill('/files/long.pdf')
  await expect(pageAt(page, 1, 200).locator('canvas')).toBeVisible()
}

/** Compares where the letters are drawn with where the selectable text lies. */
function measureText(pdfPage: Locator) {
  return pdfPage.evaluate((element) => {
    const canvas = element.querySelector('canvas')
    const context = canvas?.getContext('2d')
    if (!canvas || !context) throw new Error('The page has no canvas')
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    const host = canvas.getBoundingClientRect()
    const ratio = canvas.width / host.width

    const ink = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
    for (let index = 0; index < data.length; index += 4) {
      if ((data[index] ?? 255) > 128) continue
      const x = ((index / 4) % canvas.width) / ratio
      const y = Math.floor(index / 4 / canvas.width) / ratio
      ink.left = Math.min(ink.left, x)
      ink.right = Math.max(ink.right, x)
      ink.top = Math.min(ink.top, y)
      ink.bottom = Math.max(ink.bottom, y)
    }

    const boxes = [...element.querySelectorAll('.pdfpane-text span')]
      .map((span) => span.getBoundingClientRect())
      .filter(({ width }) => width > 0)
    const text = {
      left: Math.min(...boxes.map(({ left }) => left)) - host.left,
      right: Math.max(...boxes.map(({ right }) => right)) - host.left,
      top: Math.min(...boxes.map(({ top }) => top)) - host.top,
      bottom: Math.max(...boxes.map(({ bottom }) => bottom)) - host.top,
    }
    return { ink, text }
  })
}

for (const [number, name] of [
  [1, 'portrait'],
  [2, 'landscape'],
  [3, 'rotated'],
] as const) {
  test(`draws a ${name} page with its text in the same place`, async ({ page }) => {
    await page.goto('/')
    await expect(pageAt(page, 1).locator('canvas')).toBeVisible()
    if (number > 1) await scrollToPage(page, 2)
    await scrollToPage(page, number)
    await expect(pageAt(page, number).locator('.pdfpane-text span').first()).toBeAttached()

    const { ink, text } = await measureText(pageAt(page, number))
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      expect(Math.abs(ink[side] - text[side]), side).toBeLessThan(ALIGNMENT_TOLERANCE_PX)
    }
  })
}

test('selects the text of a page', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Select this text to copy it.').click({ clickCount: 3 })

  const selected = await page.evaluate(() => window.getSelection()?.toString().trim())
  expect(selected).toBe('Select this text to copy it.')
})

test('links to websites and to other pages', async ({ page }) => {
  await page.goto('/')
  const link = pageAt(page, 1).getByRole('link', { name: 'Rendered with PDF.js' })
  await expect(link).toHaveAttribute('href', 'https://mozilla.github.io/pdf.js/')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')

  await page.getByRole('button', { name: 'Go to page 3' }).click()
  await expect(pageAt(page, 3)).toBeInViewport()
  await expect(page.getByRole('group', { name: 'Pages', exact: true })).toBeFocused()
})

test('keeps only the pages in view of a long file', async ({ page }) => {
  await openLongPdf(page)
  const drawn = page.locator('.pdfpane-page')
  expect(await drawn.count()).toBeLessThan(6)

  const list = page.getByRole('group', { name: 'Pages', exact: true })
  await list.evaluate((element) => element.scrollTo(0, element.scrollHeight))

  await expect(pageAt(page, 200, 200)).toBeInViewport()
  await expect(page.getByText('Page number 200')).toBeAttached()
  await expect(pageAt(page, 200, 200).locator('canvas')).toBeVisible()
  await expect(pageAt(page, 1, 200)).toHaveCount(0)
  expect(await drawn.count()).toBeLessThan(6)
})

test('scrolls from the keyboard', async ({ page }) => {
  await openLongPdf(page)
  const list = page.getByRole('group', { name: 'Pages', exact: true })
  await list.focus()
  await page.keyboard.press('PageDown')

  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(100)
})

test('fits the page again when the window becomes narrower', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.goto('/')
  const canvas = pageAt(page, 1).locator('canvas')
  await expect(canvas).toBeVisible()

  await page.setViewportSize({ width: 400, height: 800 })
  await expect
    .poll(async () => {
      const [drawn, shown] = await canvas.evaluate((element: HTMLCanvasElement) => [
        element.width,
        element.getBoundingClientRect().width * window.devicePixelRatio,
      ])
      return (shown ?? 0) < 400 * 3 && Math.abs((drawn ?? 0) - (shown ?? 0)) <= 2
    })
    .toBe(true)
})
