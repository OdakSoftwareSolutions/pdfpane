import type { PdfLoadErrorKind } from './lib/pdfDocumentState.js'

export interface PdfPaneLabels {
  /** Accessible name of the viewer region. */
  viewer: string
  /** Text of the link that opens the PDF itself. */
  openPdf: string
  loading: string
  pageCount: (count: number) => string
  /** Accessible name of the scrollable page list. */
  pages: string
  /** Accessible name of one page. */
  page: (pageNumber: number, count: number) => string
  goToPage: (pageNumber: number) => string
  pageError: string
  retry: string
  passwordPrompt: string
  password: string
  passwordSubmit: string
  passwordIncorrect: string
  /** One message for each kind of failure. */
  errors: Readonly<Record<PdfLoadErrorKind, string>>
}

export type PdfPaneLabelOverrides = Partial<Omit<PdfPaneLabels, 'errors'>> & {
  errors?: Partial<PdfPaneLabels['errors']>
}

const DEFAULT_LABELS: Readonly<PdfPaneLabels> = {
  viewer: 'PDF viewer',
  openPdf: 'Open PDF',
  loading: 'Loading PDF…',
  pageCount: (count) => (count === 1 ? '1 page' : `${count} pages`),
  pages: 'Pages',
  page: (pageNumber, count) => `Page ${pageNumber} of ${count}`,
  goToPage: (pageNumber) => `Go to page ${pageNumber}`,
  pageError: 'This page could not be displayed.',
  retry: 'Try again',
  passwordPrompt: 'This PDF is protected with a password.',
  password: 'Password',
  passwordSubmit: 'Unlock',
  passwordIncorrect: 'That password is not correct.',
  errors: {
    'invalid-url': 'This PDF address cannot be opened.',
    'not-found': 'This PDF could not be found.',
    forbidden: 'You do not have access to this PDF.',
    network:
      'The PDF could not be downloaded. Check your connection. The server may also be blocking access from this site.',
    'invalid-pdf': 'This file is not a valid PDF.',
    worker: 'The PDF viewer could not start.',
    unknown: 'The PDF could not be loaded.',
  },
}

export function resolveLabels(overrides: PdfPaneLabelOverrides = {}): PdfPaneLabels {
  return {
    ...DEFAULT_LABELS,
    ...overrides,
    errors: { ...DEFAULT_LABELS.errors, ...overrides.errors },
  }
}
