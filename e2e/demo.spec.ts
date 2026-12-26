import { resolve } from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const VIEWPORT_WIDTHS = [320, 768, 1440]
const VIEWPORT_HEIGHT = 800
const PROTECTED_PDF = resolve(import.meta.dirname, 'fixtures/protected.pdf')

const openUrl = (page: Page, url: string) => page.getByLabel('PDF address').fill(url)

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
}

test('loads a PDF from its URL', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('status')).toHaveText('3 pages')
  await expect(page.getByRole('link', { name: 'Open PDF' })).toHaveAttribute('href', '/sample.pdf')
  await expectAccessible(page)
})

test('opens a protected PDF after a wrong and a right password', async ({ page }) => {
  await page.route('**/files/protected.pdf', (route) =>
    route.fulfill({ path: PROTECTED_PDF, contentType: 'application/pdf' }),
  )
  await page.goto('/')
  await openUrl(page, '/files/protected.pdf')

  const password = page.getByLabel('Password')
  await password.fill('wrong')
  await password.press('Enter')
  await expect(page.getByRole('alert')).toHaveText('That password is not correct.')
  await expect(password).toBeFocused()
  await expectAccessible(page)

  await password.fill('secret')
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(page.getByRole('status')).toHaveText('1 page')
})

for (const { status, message } of [
  { status: 404, message: 'This PDF could not be found.' },
  { status: 403, message: 'You do not have access to this PDF.' },
  { status: 500, message: 'The PDF could not be loaded.' },
]) {
  test(`explains a ${status} response`, async ({ page }) => {
    await page.route('**/files/broken.pdf', (route) => route.fulfill({ status }))
    await page.goto('/')
    await openUrl(page, '/files/broken.pdf')

    await expect(page.getByRole('alert')).toHaveText(message)
    await expectAccessible(page)
  })
}

test('explains a file that is not a PDF', async ({ page }) => {
  await page.route('**/files/page.pdf', (route) =>
    route.fulfill({ body: '<h1>Not a PDF</h1>', contentType: 'text/html' }),
  )
  await page.goto('/')
  await openUrl(page, '/files/page.pdf')

  await expect(page.getByRole('alert')).toHaveText('This file is not a valid PDF.')
})

test('recovers from a network failure with "Try again"', async ({ page }) => {
  await page.goto('/')
  await page.route('**/files/flaky.pdf', (route) => route.abort())
  await openUrl(page, '/files/flaky.pdf')
  await expect(page.getByRole('alert')).toContainText('The PDF could not be downloaded.')

  await page.unroute('**/files/flaky.pdf')
  await page.route('**/files/flaky.pdf', (route) =>
    route.fulfill({ path: 'demo/public/sample.pdf', contentType: 'application/pdf' }),
  )
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('status')).toHaveText('3 pages')
})

test('explains a worker that cannot be loaded', async ({ page }) => {
  await page.route('**/pdfWorker.js*', (route) => route.fulfill({ status: 404 }))
  await page.goto('/')

  await expect(page.getByRole('alert')).toHaveText('The PDF viewer could not start.')
})

test('aborts the old download and closes its worker when the URL changes', async ({ page }) => {
  await page.route('**/files/slow.pdf', () => {
    // Left unanswered, so that the download is still running when the URL changes.
  })
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText('3 pages')

  const started = page.waitForRequest('**/files/slow.pdf')
  await openUrl(page, '/files/slow.pdf')
  await started

  const aborted = page.waitForEvent('requestfailed', (request) =>
    request.url().endsWith('/files/slow.pdf'),
  )
  await openUrl(page, '/sample.pdf')
  await aborted
  await expect(page.getByRole('status')).toHaveText('3 pages')
  await expect.poll(() => page.workers().length).toBe(1)
})

test('refuses an unsafe address', async ({ page }) => {
  await page.goto('/')
  await openUrl(page, 'javascript:alert(1)')

  await expect(page.getByRole('alert')).toHaveText('This PDF address cannot be opened.')
  await expect(page.getByRole('link', { name: 'Open PDF' })).toHaveCount(0)
})

for (const width of VIEWPORT_WIDTHS) {
  test(`does not overflow horizontally at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await page.goto('/')
    await expect(page.getByRole('status')).toHaveText('3 pages')

    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(contentWidth).toBeLessThanOrEqual(width)
  })
}
