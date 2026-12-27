import { useCallback, useEffect, useState } from 'react'
import { loadPdf, type PdfRequest } from './lib/loadPdf.js'
import type { PdfDocumentState } from './lib/pdfDocumentState.js'

export type UsePdfDocumentOptions = Omit<PdfRequest, 'url'>

export interface UsePdfDocumentResult {
  state: PdfDocumentState
  /** Loads the same PDF again, for example after a network error. */
  retry: () => void
}

const LOADING: PdfDocumentState = { status: 'loading', progress: null }

/**
 * Loads the PDF at `url`. The download is cancelled and its memory freed when the request changes
 * or the component unmounts, so do not keep `state.document` anywhere else.
 */
export function usePdfDocument(
  url: string,
  { httpHeaders, withCredentials, workerSrc, assetsUrl }: UsePdfDocumentOptions = {},
): UsePdfDocumentResult {
  const [attempt, setAttempt] = useState(0)
  const [latest, setLatest] = useState<{ loadKey: string; state: PdfDocumentState } | null>(null)

  // Compared by value: callers usually pass a new `httpHeaders` object on every render.
  const requestKey = JSON.stringify({ url, httpHeaders, withCredentials, workerSrc, assetsUrl })
  const loadKey = `${attempt}:${requestKey}`

  useEffect(() => {
    const cancel = loadPdf(JSON.parse(requestKey) as PdfRequest, (state) =>
      setLatest({ loadKey, state }),
    )
    return () => {
      cancel()
      // The document is gone now, and the same key may come back before another state arrives.
      setLatest(null)
    }
  }, [loadKey, requestKey])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  return { state: latest?.loadKey === loadKey ? latest.state : LOADING, retry }
}
