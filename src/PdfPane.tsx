import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import { type PdfPaneLabelOverrides, resolveLabels } from './labels.js'
import type { PdfRequest } from './lib/loadPdf.js'
import { isPdfUrlAllowed } from './lib/pdfUrl.js'
import { PdfStatus } from './PdfStatus.js'
import { usePdfDocument } from './usePdfDocument.js'

export interface PdfPaneProps
  extends Omit<ComponentPropsWithoutRef<'section'>, 'children'>, PdfRequest {
  /** Address of the PDF: absolute, relative or a `blob:` URL. */
  url: string
  /** Overrides for the built-in English texts. */
  labels?: PdfPaneLabelOverrides
}

export const PdfPane = forwardRef<HTMLElement, PdfPaneProps>(function PdfPane(
  { url, httpHeaders, withCredentials, workerSrc, labels, className, ...rest },
  ref,
) {
  const text = resolveLabels(labels)
  const { state, retry } = usePdfDocument(url, { httpHeaders, withCredentials, workerSrc })
  // A plain link cannot send request headers, so it would only lead to an error page.
  const hasLink = !httpHeaders && isPdfUrlAllowed(url)

  return (
    <section
      aria-label={text.viewer}
      {...rest}
      ref={ref}
      className={className ? `pdfpane ${className}` : 'pdfpane'}
    >
      <PdfStatus state={state} labels={text} onRetry={retry} />
      {hasLink && (
        <a className="pdfpane-link" href={url} target="_blank" rel="noopener noreferrer">
          {text.openPdf}
        </a>
      )}
    </section>
  )
})
