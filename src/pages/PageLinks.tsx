import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { useEffect, useState } from 'react'
import type { PdfPaneLabels } from '../labels.js'
import { loadPageLinks, type PageLink } from './loadPageLinks.js'

interface PageLinksProps {
  document: PDFDocumentProxy
  page: PDFPageProxy
  labels: PdfPaneLabels
  onGoToPage: (pageNumber: number) => void
}

export function PageLinks({ document, page, labels, onGoToPage }: PageLinksProps) {
  const [links, setLinks] = useState<PageLink[]>([])

  useEffect(() => {
    let isCurrent = true
    loadPageLinks(document, page).then(
      (loaded) => {
        if (isCurrent) setLinks(loaded)
      },
      () => {
        // Unreadable links leave the page without them, which is better than no page.
      },
    )
    return () => {
      isCurrent = false
    }
  }, [document, page])

  return links.map(({ id, text, box, target }) =>
    'url' in target ? (
      <a
        key={id}
        className="pdfpane-page-link"
        style={box}
        href={target.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={text}
      />
    ) : (
      <button
        key={id}
        type="button"
        className="pdfpane-page-link"
        style={box}
        aria-label={labels.goToPage(target.pageNumber)}
        onClick={() => onGoToPage(target.pageNumber)}
      />
    ),
  )
}
