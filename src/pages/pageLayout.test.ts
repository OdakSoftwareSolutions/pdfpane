import { describe, expect, test } from 'vitest'
import { canvasScale, fitScale } from './pageLayout.js'

const A4 = { width: 595, height: 842 }
const ACTUAL_SIZE = 96 / 72

describe('fitScale', () => {
  test('shrinks a page to the available width', () => {
    expect(fitScale(A4, 297.5)).toBe(0.5)
  })

  test('never shows a page above its actual size', () => {
    expect(fitScale(A4, 5000)).toBe(ACTUAL_SIZE)
  })

  test('stays positive when there is no room', () => {
    expect(fitScale(A4, -10)).toBeGreaterThan(0)
  })
})

describe('canvasScale', () => {
  test('follows the pixel density of the screen', () => {
    expect(canvasScale(A4, 1, 2)).toBe(2)
  })

  test('limits the canvas area of very large pages', () => {
    const poster = { width: 10_000, height: 10_000 }
    const scale = canvasScale(poster, 1, 2)

    expect(poster.width * scale * (poster.height * scale)).toBeLessThanOrEqual(2 ** 24 + 1)
  })
})
