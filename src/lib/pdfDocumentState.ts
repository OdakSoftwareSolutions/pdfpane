import type { PDFDocumentProxy } from 'pdfjs-dist'

export type PdfLoadErrorKind =
  /** `url` is empty, malformed or uses an unsupported protocol. */
  | 'invalid-url'
  /** The server answered 404 or 410. */
  | 'not-found'
  /** The server answered 401 or 403. */
  | 'forbidden'
  /** No readable answer: offline, unreachable server or missing CORS headers. */
  | 'network'
  /** The file was downloaded but is not a readable PDF. */
  | 'invalid-pdf'
  /** The PDF.js worker script could not be loaded or started. */
  | 'worker'
  | 'unknown'

export class PdfLoadError extends Error {
  override readonly name = 'PdfLoadError'

  constructor(
    readonly kind: PdfLoadErrorKind,
    options?: ErrorOptions,
  ) {
    super(`Could not load the PDF (${kind})`, options)
  }
}

export interface PdfLoadProgress {
  /** Bytes received so far. */
  loaded: number
  /** Size in bytes, or `null` when the server does not send it. */
  total: number | null
}

export type PdfDocumentState =
  | { status: 'loading'; progress: PdfLoadProgress | null }
  | {
      status: 'password'
      /** `true` when the previous password was wrong. */
      isRetry: boolean
      submitPassword: (password: string) => void
    }
  | { status: 'ready'; document: PDFDocumentProxy }
  | { status: 'error'; error: PdfLoadError }
