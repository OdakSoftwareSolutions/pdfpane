import { useVirtualizer } from '@tanstack/react-virtual'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useCallback, useLayoutEffect, useRef } from 'react'
import type { PdfPaneLabels } from '../labels.js'
import { fitScale, type PageSize } from './pageLayout.js'
import { PdfPage } from './PdfPage.js'
import { usePage } from './usePage.js'
import { useInnerWidth, usePixelRatio } from './useScreen.js'

const PAGE_GAP = 16
/** Pages kept ready above and below the visible ones. */
const OVERSCAN = 1
/** Only used when the first page cannot be read. */
const A4: PageSize = { width: 595, height: 842 }

interface PdfPagesProps {
  document: PDFDocumentProxy
  labels: PdfPaneLabels
}

/** Scrollable list that only holds the pages in view, so long files stay light. */
export function PdfPages({ document, labels }: PdfPagesProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const availableWidth = useInnerWidth(scrollRef) - 2 * PAGE_GAP
  const pixelRatio = usePixelRatio()

  // Most files use one page size, so the first page is a good guess for the others.
  const firstPage = usePage(document, 1)
  const expectedSize = firstPage?.getViewport({ scale: 1 }) ?? A4
  const expectedHeight = expectedSize.height * fitScale(expectedSize, availableWidth)

  // oxlint-disable-next-line react/incompatible-library -- The result is not memoized here.
  const virtualizer = useVirtualizer({
    count: firstPage === undefined ? 0 : document.numPages,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => expectedHeight,
    gap: PAGE_GAP,
    paddingStart: PAGE_GAP,
    paddingEnd: PAGE_GAP,
    overscan: OVERSCAN,
    useFlushSync: false,
  })

  useLayoutEffect(() => {
    virtualizer.measure({ keepMeasured: true })
  }, [virtualizer, expectedHeight])

  const goToPage = useCallback(
    (pageNumber: number) => {
      virtualizer.scrollToIndex(pageNumber - 1, { align: 'start' })
      // The link that was used may scroll out of the document and take the focus with it.
      scrollRef.current?.focus({ preventScroll: true })
    },
    [virtualizer],
  )

  return (
    // A scrollable area has to be focusable to be usable from the keyboard.
    <div
      ref={scrollRef}
      className="pdfpane-pages"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="group"
      aria-label={labels.pages}
    >
      <div className="pdfpane-pages-inner" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ key, index, start }) => (
          <div
            key={key}
            ref={virtualizer.measureElement}
            data-index={index}
            className="pdfpane-slot"
            style={{ transform: `translateY(${start}px)` }}
          >
            <PdfPage
              document={document}
              pageNumber={index + 1}
              expectedSize={expectedSize}
              availableWidth={availableWidth}
              pixelRatio={pixelRatio}
              labels={labels}
              onGoToPage={goToPage}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
