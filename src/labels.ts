export interface PdfPaneLabels {
  /** Accessible name of the viewer region. */
  viewer: string
  /** Text of the link that opens the PDF itself. */
  openPdf: string
  /** Shown when `url` is empty, malformed or uses an unsupported protocol. */
  invalidUrl: string
}

export const DEFAULT_LABELS: Readonly<PdfPaneLabels> = {
  viewer: 'PDF viewer',
  openPdf: 'Open PDF',
  invalidUrl: 'This PDF address cannot be opened.',
}
