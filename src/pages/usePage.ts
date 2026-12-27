import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { useEffect, useState } from 'react'

interface PageResult {
  document: PDFDocumentProxy
  pageNumber: number
  page: PDFPageProxy | null
}

/** Reads one page. `page` is `undefined` while loading and `null` when it cannot be read. */
export function usePage(
  document: PDFDocumentProxy,
  pageNumber: number,
): PDFPageProxy | null | undefined {
  const [result, setResult] = useState<PageResult | null>(null)

  useEffect(() => {
    let isCurrent = true
    const finish = (page: PDFPageProxy | null) => {
      if (isCurrent) setResult({ document, pageNumber, page })
    }
    // PDF.js throws right away, instead of rejecting, when the document has been closed.
    const load = async () => document.getPage(pageNumber)
    load().then(finish, () => finish(null))
    return () => {
      isCurrent = false
    }
  }, [document, pageNumber])

  const isFresh = result?.document === document && result.pageNumber === pageNumber
  return isFresh ? result.page : undefined
}
