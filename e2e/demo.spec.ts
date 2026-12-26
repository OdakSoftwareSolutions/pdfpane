import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const VIEWPORT_WIDTHS = [320, 768, 1440]
const VIEWPORT_HEIGHT = 800

test('updates the viewer when the address changes', async ({ page }) => {
  await page.goto('/')
  const address = page.getByLabel('PDF address')

  await address.fill('https://example.com/other.pdf')
  await expect(page.getByRole('link', { name: 'Open PDF' })).toHaveAttribute(
    'href',
    'https://example.com/other.pdf',
  )

  await address.fill('javascript:alert(1)')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open PDF' })).toHaveCount(0)
})

test('has no detectable accessibility violations', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'PDF viewer' })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.getByLabel('PDF address').fill('')
  await expect(page.getByRole('alert')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

for (const width of VIEWPORT_WIDTHS) {
  test(`does not overflow horizontally at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await page.goto('/')
    await expect(page.getByRole('region', { name: 'PDF viewer' })).toBeVisible()

    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(contentWidth).toBeLessThanOrEqual(width)
  })
}
