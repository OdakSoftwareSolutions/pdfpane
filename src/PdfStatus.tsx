import type { PdfPaneLabels } from './labels.js'
import type { PdfDocumentState, PdfLoadProgress } from './lib/pdfDocumentState.js'
import { PasswordForm } from './PasswordForm.js'

interface PdfStatusProps {
  state: PdfDocumentState
  labels: PdfPaneLabels
  onRetry: () => void
}

function fractionOf(progress: PdfLoadProgress | null): number | undefined {
  if (!progress?.total) return undefined
  return Math.min(progress.loaded / progress.total, 1)
}

export function PdfStatus({ state, labels, onRetry }: PdfStatusProps) {
  switch (state.status) {
    case 'loading':
      return (
        <>
          <output className="pdfpane-message">{labels.loading}</output>
          <progress
            className="pdfpane-progress"
            aria-label={labels.loading}
            value={fractionOf(state.progress)}
          />
        </>
      )
    case 'password':
      return (
        <PasswordForm isRetry={state.isRetry} labels={labels} onSubmit={state.submitPassword} />
      )
    case 'ready':
      return (
        <output className="pdfpane-message">{labels.pageCount(state.document.numPages)}</output>
      )
    case 'error':
      return (
        <>
          <p className="pdfpane-error" role="alert">
            {labels.errors[state.error.kind]}
          </p>
          {state.error.kind !== 'invalid-url' && (
            <button className="pdfpane-button" type="button" onClick={onRetry}>
              {labels.retry}
            </button>
          )}
        </>
      )
  }
}
