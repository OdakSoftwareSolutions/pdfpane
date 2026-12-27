import type { PDFDocumentLoadingTask } from 'pdfjs-dist'
import { type PdfDocumentState, PdfLoadError } from './pdfDocumentState.js'
import { isPdfUrlAllowed } from './pdfUrl.js'
import { toPdfLoadError } from './toPdfLoadError.js'

export interface PdfRequest {
  url: string
  /** Extra request headers, for example `Authorization`. */
  httpHeaders?: Record<string, string> | undefined
  /** Sends cookies with cross-origin requests. */
  withCredentials?: boolean | undefined
  /** Same-origin address of the PDF.js worker, for setups that cannot bundle it. */
  workerSrc?: string | undefined
  /** Address of a copy of the `cmaps`, `iccs`, `standard_fonts` and `wasm` folders of PDF.js. */
  assetsUrl?: string | undefined
}

/** Absolute, because the worker would resolve a relative address against its own. */
function assetOptions(assetsUrl: string | undefined) {
  if (!assetsUrl) return {}
  const base = new URL(assetsUrl.replace(/\/*$/, '/'), window.location.href)
  const folder = (name: string) => new URL(`${name}/`, base).href
  return {
    cMapUrl: folder('cmaps'),
    iccUrl: folder('iccs'),
    standardFontDataUrl: folder('standard_fonts'),
    wasmUrl: folder('wasm'),
  }
}

function createWorker(workerSrc: string | undefined): Worker {
  try {
    // Bundlers only recognize the worker when this expression is written out in full.
    return workerSrc
      ? new Worker(workerSrc, { type: 'module' })
      : new Worker(new URL('../pdfWorker.js', import.meta.url), { type: 'module' })
  } catch (cause) {
    throw new PdfLoadError('worker', { cause })
  }
}

/** PDF.js waits forever for a worker that failed to load, so the failure is raised here. */
function rejectOnWorkerFailure(worker: Worker): Promise<never> {
  return new Promise((_, reject) => {
    worker.addEventListener('error', (cause) => {
      worker.terminate()
      reject(new PdfLoadError('worker', { cause }))
    })
  })
}

/** The worker has to outlive the task: PDF.js needs its reply to stop the download. */
async function release(task: PDFDocumentLoadingTask, closeWorker: () => void): Promise<void> {
  try {
    await task.destroy()
  } catch {
    // The task was already broken, and closing its worker is all that is left to do.
  } finally {
    closeWorker()
  }
}

/** Loads a PDF and reports every state change. Returns a function that cancels and cleans up. */
export function loadPdf(
  request: PdfRequest,
  onChange: (state: PdfDocumentState) => void,
): () => void {
  let isStopped = false
  let hasReceivedData = false
  let cleanUp: (() => void) | undefined

  const emit = (state: PdfDocumentState) => {
    if (!isStopped) onChange(state)
  }
  const stop = () => {
    isStopped = true
    cleanUp?.()
    cleanUp = undefined
  }

  const start = async () => {
    const { url, httpHeaders, withCredentials = false, workerSrc, assetsUrl } = request
    if (!isPdfUrlAllowed(url)) throw new PdfLoadError('invalid-url')

    const { getDocument, PasswordResponses, PDFWorker } = await import('pdfjs-dist')
    if (isStopped) return

    const port = createWorker(workerSrc)
    const workerFailure = rejectOnWorkerFailure(port)
    const worker = PDFWorker.create({ port })
    const task = getDocument({
      url,
      withCredentials,
      worker,
      ...(httpHeaders && { httpHeaders }),
      ...assetOptions(assetsUrl),
    })
    cleanUp = () =>
      void release(task, () => {
        worker.destroy()
        port.terminate()
      })

    task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
      hasReceivedData = true
      emit({ status: 'loading', progress: { loaded, total: total > 0 ? total : null } })
    }
    task.onPassword = (updatePassword: (password: string) => void, reason: number) => {
      emit({
        status: 'password',
        isRetry: reason === PasswordResponses.INCORRECT_PASSWORD,
        submitPassword: (password) => {
          emit({ status: 'loading', progress: null })
          updatePassword(password)
        },
      })
    }

    emit({ status: 'ready', document: await Promise.race([task.promise, workerFailure]) })
  }

  start().catch((cause: unknown) => {
    emit({ status: 'error', error: toPdfLoadError(cause, hasReceivedData) })
    stop()
  })

  return stop
}
