import { PdfLoadError, type PdfLoadErrorKind } from './pdfDocumentState.js'

const KIND_BY_HTTP_STATUS: ReadonlyMap<unknown, PdfLoadErrorKind> = new Map([
  [401, 'forbidden'],
  [403, 'forbidden'],
  [404, 'not-found'],
  [410, 'not-found'],
])

/** Errors cross the worker boundary, so they are recognized by name rather than by class. */
function kindOf(error: Error, hasReceivedData: boolean): PdfLoadErrorKind {
  if (error.name === 'InvalidPDFException') return 'invalid-pdf'
  if (error.name === 'ResponseException' && 'status' in error) {
    return KIND_BY_HTTP_STATUS.get(error.status) ?? 'unknown'
  }

  // `fetch` rejects with a TypeError, which PDF.js only keeps as text.
  const isTypeError = 'details' in error && String(error.details).startsWith('TypeError')
  return isTypeError && !hasReceivedData ? 'network' : 'unknown'
}

export function toPdfLoadError(cause: unknown, hasReceivedData: boolean): PdfLoadError {
  if (cause instanceof PdfLoadError) return cause
  return new PdfLoadError(cause instanceof Error ? kindOf(cause, hasReceivedData) : 'unknown', {
    cause,
  })
}
