import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import { DEFAULT_LABELS, type PdfPaneLabels } from './labels.js'
import { isPdfUrlAllowed } from './lib/pdfUrl.js'

export interface PdfPaneProps extends Omit<ComponentPropsWithoutRef<'section'>, 'children'> {
  /** Address of the PDF: absolute, relative or a `blob:` URL. */
  url: string
  /** Overrides for the built-in English texts. */
  labels?: Partial<PdfPaneLabels>
}

export const PdfPane = forwardRef<HTMLElement, PdfPaneProps>(function PdfPane(
  { url, labels, className, ...rest },
  ref,
) {
  const text = { ...DEFAULT_LABELS, ...labels }

  return (
    <section
      aria-label={text.viewer}
      {...rest}
      ref={ref}
      className={className ? `pdfpane ${className}` : 'pdfpane'}
    >
      {isPdfUrlAllowed(url) ? (
        <a className="pdfpane-link" href={url} target="_blank" rel="noopener noreferrer">
          {text.openPdf}
        </a>
      ) : (
        <p className="pdfpane-error" role="alert">
          {text.invalidUrl}
        </p>
      )}
    </section>
  )
})
