/** PDF sizes are in points (1/72 inch), CSS pixels are 1/96 inch. */
const ACTUAL_SIZE = 96 / 72
const MIN_SCALE = 0.05

/** Safari on iOS draws nothing on a canvas above this area. */
const MAX_CANVAS_PIXELS = 2 ** 24

export interface PageSize {
  width: number
  height: number
}

/** Fits a page into the available width without enlarging it past its actual size. */
export function fitScale(page: PageSize, availableWidth: number): number {
  return Math.max(MIN_SCALE, Math.min(ACTUAL_SIZE, availableWidth / page.width))
}

/** Scale of the canvas itself, which has more pixels than its CSS size on dense screens. */
export function canvasScale(page: PageSize, scale: number, pixelRatio: number): number {
  const largest = Math.sqrt(MAX_CANVAS_PIXELS / (page.width * page.height))
  return Math.min(scale * pixelRatio, largest)
}
