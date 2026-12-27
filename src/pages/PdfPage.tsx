import type { PDFDocumentProxy } from 'pdfjs-dist'
import { type CSSProperties, useCallback, useState } from 'react'
import type { PdfPaneLabels } from '../labels.js'
import { PageCanvas } from './PageCanvas.js'
import { fitScale, type PageSize } from './pageLayout.js'
import { PageLinks } from './PageLinks.js'
import { PageText } from './PageText.js'
import { usePage } from './usePage.js'

interface PdfPageProps {
  document: PDFDocumentProxy
  pageNumber: number
  /** Used until the real size of this page is known. */
  expectedSize: PageSize
  availableWidth: number
  pixelRatio: number
  labels: PdfPaneLabels
  onGoToPage: (pageNumber: number) => void
}

export function PdfPage({
  document,
  pageNumber,
  expectedSize,
  availableWidth,
  pixelRatio,
  labels,
  onGoToPage,
}: PdfPageProps) {
  const page = usePage(document, pageNumber)
  const [hasDrawError, setHasDrawError] = useState(false)
  const handleError = useCallback(() => setHasDrawError(true), [])

  const { width, height } = page?.getViewport({ scale: 1 }) ?? expectedSize
  const scale = fitScale({ width, height }, availableWidth)
  const style = {
    width: width * scale,
    height: height * scale,
    // Read by the text that PDF.js lays out.
    '--total-scale-factor': scale * (page?.userUnit ?? 1),
  } as CSSProperties

  return (
    <div
      className="pdfpane-page"
      role="group"
      aria-label={labels.page(pageNumber, document.numPages)}
      style={style}
    >
      {page === null || hasDrawError ? (
        <p className="pdfpane-page-error">{labels.pageError}</p>
      ) : (
        page && (
          <>
            <PageCanvas page={page} scale={scale} pixelRatio={pixelRatio} onError={handleError} />
            <PageText page={page} />
            <PageLinks document={document} page={page} labels={labels} onGoToPage={onGoToPage} />
          </>
        )
      )}
    </div>
  )
}
