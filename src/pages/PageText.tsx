import type { PDFPageProxy, TextLayer } from 'pdfjs-dist'
import { useEffect, useRef } from 'react'

/** Invisible text on top of the drawing, for selecting, copying and screen readers. */
export function PageText({ page }: { page: PDFPageProxy }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    let isCurrent = true
    let layer: TextLayer | undefined

    const addText = async () => {
      const pdfjs = await import('pdfjs-dist')
      if (!isCurrent) return
      layer = new pdfjs.TextLayer({
        textContentSource: page.streamTextContent(),
        container,
        viewport: page.getViewport({ scale: 1 }),
      })
      await layer.render()
      if (!isCurrent) return
      // Fills the space around the text while selecting, or the selection would jump.
      const end = window.document.createElement('div')
      end.className = 'pdfpane-text-end'
      container.append(end)
    }
    addText().catch(() => {
      // Cancelled, or the page has unreadable text. The drawing itself is still fine to show.
    })

    return () => {
      isCurrent = false
      layer?.cancel()
      container.replaceChildren()
    }
  }, [page])

  return <div ref={containerRef} className="pdfpane-text" />
}
