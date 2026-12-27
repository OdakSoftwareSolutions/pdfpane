import type { PDFPageProxy, RenderTask } from 'pdfjs-dist'
import { useEffect, useRef } from 'react'
import { canvasScale } from './pageLayout.js'

/** Wait for a resize to settle before drawing again. */
const REDRAW_DELAY_MS = 150

interface PageCanvasProps {
  page: PDFPageProxy
  scale: number
  pixelRatio: number
  onError: () => void
}

/** Browsers free the memory of a canvas late, unless it is emptied. */
function clear(host: HTMLElement) {
  for (const canvas of host.querySelectorAll('canvas')) {
    canvas.width = 0
    canvas.height = 0
  }
  host.replaceChildren()
}

export function PageCanvas({ page, scale, pixelRatio, onError }: PageCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    let isCurrent = true
    let task: RenderTask | undefined

    // Drawn on a new canvas, so the previous drawing stays visible until this one is complete.
    const draw = async () => {
      const canvas = window.document.createElement('canvas')
      const viewport = page.getViewport({
        scale: canvasScale(page.getViewport({ scale: 1 }), scale, pixelRatio),
      })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      task = page.render({ canvas, viewport })
      await task.promise
      if (!isCurrent) return
      clear(host)
      host.append(canvas)
    }
    const timer = setTimeout(
      () => {
        draw().catch(() => {
          if (isCurrent) onError()
        })
      },
      host.hasChildNodes() ? REDRAW_DELAY_MS : 0,
    )

    return () => {
      isCurrent = false
      clearTimeout(timer)
      task?.cancel()
    }
  }, [page, scale, pixelRatio, onError])

  useEffect(() => {
    const host = hostRef.current
    return () => {
      if (host) clear(host)
      page.cleanup()
    }
  }, [page])

  return <div ref={hostRef} className="pdfpane-canvas" aria-hidden="true" />
}
