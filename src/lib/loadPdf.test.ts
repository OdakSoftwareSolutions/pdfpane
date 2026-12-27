import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { PdfDocumentState } from './pdfDocumentState.js'
import { loadPdf, type PdfRequest } from './loadPdf.js'

const pdfjs = vi.hoisted(() => ({
  getDocument: vi.fn(),
  destroyWorker: vi.fn(),
}))

vi.mock('pdfjs-dist', () => ({
  getDocument: pdfjs.getDocument,
  PDFWorker: { create: () => ({ destroy: pdfjs.destroyWorker }) },
  PasswordResponses: { NEED_PASSWORD: 1, INCORRECT_PASSWORD: 2 },
}))

class FakeWorker extends EventTarget {
  static instances: FakeWorker[] = []
  terminate = vi.fn()

  constructor(readonly src: string | URL) {
    super()
    FakeWorker.instances.push(this)
  }
}

interface FakeTask {
  promise: Promise<unknown>
  destroy: () => Promise<void>
  onProgress?: (progress: { loaded: number; total: number }) => void
  onPassword?: (update: (password: string) => void, reason: number) => void
}

const REQUEST: PdfRequest = { url: 'https://example.com/report.pdf' }

function fakeTask() {
  const { promise, resolve, reject } = Promise.withResolvers<unknown>()
  const destroy = vi.fn(() => Promise.resolve())
  const task: FakeTask = { promise, destroy }
  pdfjs.getDocument.mockReturnValue(task)
  return { task, resolve, reject, destroy }
}

function start(request: PdfRequest = REQUEST) {
  const states: PdfDocumentState[] = []
  const cancel = loadPdf(request, (state) => states.push(state))
  return { states, cancel }
}

const untilRequested = () => vi.waitFor(() => expect(pdfjs.getDocument).toHaveBeenCalled())

beforeEach(() => {
  vi.clearAllMocks()
  FakeWorker.instances = []
  vi.stubGlobal('Worker', FakeWorker)
})

describe('loadPdf', () => {
  test('reports progress and then the document', async () => {
    const { task, resolve } = fakeTask()
    const { states } = start({ ...REQUEST, httpHeaders: { 'X-Key': 'a' }, withCredentials: true })
    await untilRequested()

    task.onProgress?.({ loaded: 10, total: 40 })
    task.onProgress?.({ loaded: 20, total: 0 })
    const document = { numPages: 3 }
    resolve(document)

    await vi.waitFor(() => expect(states).toHaveLength(3))
    expect(states).toEqual([
      { status: 'loading', progress: { loaded: 10, total: 40 } },
      { status: 'loading', progress: { loaded: 20, total: null } },
      { status: 'ready', document },
    ])
    expect(pdfjs.getDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        url: REQUEST.url,
        httpHeaders: { 'X-Key': 'a' },
        withCredentials: true,
      }),
    )
  })

  test.each(['/pdfjs', '/pdfjs/'])('points the worker at the assets in %s', async (assetsUrl) => {
    fakeTask()
    start({ ...REQUEST, assetsUrl })
    await untilRequested()

    const base = `${window.location.origin}/pdfjs`
    expect(pdfjs.getDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        cMapUrl: `${base}/cmaps/`,
        iccUrl: `${base}/iccs/`,
        standardFontDataUrl: `${base}/standard_fonts/`,
        wasmUrl: `${base}/wasm/`,
      }),
    )
  })

  test('asks for a password and flags a wrong one', async () => {
    const { task } = fakeTask()
    const { states } = start()
    await untilRequested()
    const update = vi.fn()

    task.onPassword?.(update, 1)
    task.onPassword?.(update, 2)

    expect(states).toMatchObject([
      { status: 'password', isRetry: false },
      { status: 'password', isRetry: true },
    ])
    const [first] = states
    if (first?.status !== 'password') throw new Error('Expected a password state')
    first.submitPassword('secret')
    expect(update).toHaveBeenCalledWith('secret')
    expect(states.at(-1)).toEqual({ status: 'loading', progress: null })
  })

  test.each([
    ['not-found', { name: 'ResponseException', status: 404 }],
    ['not-found', { name: 'ResponseException', status: 410 }],
    ['forbidden', { name: 'ResponseException', status: 401 }],
    ['forbidden', { name: 'ResponseException', status: 403 }],
    ['unknown', { name: 'ResponseException', status: 500 }],
    ['invalid-pdf', { name: 'InvalidPDFException' }],
    ['network', { name: 'UnknownErrorException', details: 'TypeError: Failed to fetch' }],
    ['unknown', { name: 'UnknownErrorException', details: 'RangeError: oops' }],
  ])('maps a failure to %s and frees the worker', async (kind, props) => {
    const { reject, destroy } = fakeTask()
    const { states } = start()
    await untilRequested()

    const cause = Object.assign(new Error('failed'), props)
    reject(cause)

    await vi.waitFor(() => expect(states).toHaveLength(1))
    expect(states[0]).toMatchObject({ status: 'error', error: { kind, cause } })
    expect(destroy).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(FakeWorker.instances[0]?.terminate).toHaveBeenCalled())
  })

  test('does not blame the network for a TypeError after data has arrived', async () => {
    const { task, reject } = fakeTask()
    const { states } = start()
    await untilRequested()

    task.onProgress?.({ loaded: 10, total: 40 })
    reject(
      Object.assign(new Error('x'), { name: 'UnknownErrorException', details: 'TypeError: x' }),
    )

    await vi.waitFor(() => expect(states.at(-1)).toMatchObject({ error: { kind: 'unknown' } }))
  })

  test('reports a worker that fails to load instead of waiting forever', async () => {
    fakeTask()
    const { states } = start({ ...REQUEST, workerSrc: '/missing.js' })
    await untilRequested()

    FakeWorker.instances[0]?.dispatchEvent(new Event('error'))

    await vi.waitFor(() => expect(states).toMatchObject([{ error: { kind: 'worker' } }]))
    expect(FakeWorker.instances[0]?.src).toBe('/missing.js')
    expect(FakeWorker.instances[0]?.terminate).toHaveBeenCalled()
  })

  test('reports a worker that the browser refuses to create', async () => {
    vi.stubGlobal('Worker', function BlockedWorker() {
      throw new DOMException('blocked', 'SecurityError')
    })
    const { states } = start()

    await vi.waitFor(() => expect(states).toMatchObject([{ error: { kind: 'worker' } }]))
    expect(pdfjs.getDocument).not.toHaveBeenCalled()
  })

  test('rejects an unsafe URL without a request', async () => {
    const { states } = start({ url: 'javascript:alert(1)' })

    await vi.waitFor(() => expect(states).toMatchObject([{ error: { kind: 'invalid-url' } }]))
    expect(FakeWorker.instances).toHaveLength(0)
  })

  test('stops the download before the worker and stays silent after cancel', async () => {
    const { task, reject, destroy } = fakeTask()
    const stopped = Promise.withResolvers<void>()
    destroy.mockReturnValue(stopped.promise)
    const { states, cancel } = start()
    await untilRequested()

    cancel()
    cancel()
    task.onProgress?.({ loaded: 1, total: 2 })
    reject(new Error('Worker was destroyed'))

    expect(destroy).toHaveBeenCalledOnce()
    expect(FakeWorker.instances[0]?.terminate).not.toHaveBeenCalled()
    stopped.resolve()
    await vi.waitFor(() => expect(FakeWorker.instances[0]?.terminate).toHaveBeenCalledOnce())
    expect(pdfjs.destroyWorker).toHaveBeenCalledOnce()
    expect(states).toEqual([])
  })

  test('creates no worker when cancelled right away', async () => {
    fakeTask()
    const { cancel } = start()
    cancel()

    await vi.dynamicImportSettled()
    expect(FakeWorker.instances).toHaveLength(0)
  })
})
