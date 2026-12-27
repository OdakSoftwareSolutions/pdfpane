import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'

const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:', 'mailto:'])

export type PageLinkTarget = { url: string } | { pageNumber: number }

export interface PageLink {
  id: string
  text: string
  /** Position in percent, so that it holds at every zoom level. */
  box: { left: string; top: string; width: string; height: string }
  target: PageLinkTarget
}

/** The fields this module reads. PDF.js itself types annotations as `any`. */
interface LinkAnnotation {
  subtype: string
  id: string
  rect: number[]
  url?: string
  dest?: string | unknown[] | null
  overlaidText?: string
}

function isUrlAllowed(url: string): boolean {
  try {
    return ALLOWED_PROTOCOLS.has(new URL(url).protocol)
  } catch {
    return false
  }
}

async function findPageNumber(
  document: PDFDocumentProxy,
  dest: string | unknown[],
): Promise<number | null> {
  try {
    const [page] = (typeof dest === 'string' ? await document.getDestination(dest) : dest) ?? []
    if (typeof page === 'number') return page + 1
    if (typeof page !== 'object' || page === null) return null
    return (await document.getPageIndex(page as { num: number; gen: number })) + 1
  } catch {
    // The link points to a page that is not in the file.
    return null
  }
}

async function findTarget(
  document: PDFDocumentProxy,
  { url, dest }: LinkAnnotation,
): Promise<PageLinkTarget | null> {
  if (url) return isUrlAllowed(url) ? { url } : null
  if (!dest) return null
  const pageNumber = await findPageNumber(document, dest)
  return pageNumber === null ? null : { pageNumber }
}

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`

export async function loadPageLinks(
  document: PDFDocumentProxy,
  page: PDFPageProxy,
): Promise<PageLink[]> {
  const viewport = page.getViewport({ scale: 1 })
  const annotations = (await page.getAnnotations()) as LinkAnnotation[]

  const links = annotations
    .filter(({ subtype }) => subtype === 'Link')
    .map(async (annotation): Promise<PageLink | null> => {
      const target = await findTarget(document, annotation)
      if (!target) return null

      const [left = 0, bottom = 0, right = 0, top = 0] = annotation.rect
      const [x1 = 0, y1 = 0] = viewport.convertToViewportPoint(left, bottom) as number[]
      const [x2 = 0, y2 = 0] = viewport.convertToViewportPoint(right, top) as number[]
      return {
        id: annotation.id,
        text: annotation.overlaidText?.trim() || ('url' in target ? target.url : ''),
        box: {
          left: percent(Math.min(x1, x2), viewport.width),
          top: percent(Math.min(y1, y2), viewport.height),
          width: percent(Math.abs(x2 - x1), viewport.width),
          height: percent(Math.abs(y2 - y1), viewport.height),
        },
        target,
      }
    })

  return (await Promise.all(links)).filter((link) => link !== null)
}
