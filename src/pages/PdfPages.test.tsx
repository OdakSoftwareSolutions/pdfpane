import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { resolveLabels } from '../labels.js'
import { PdfPages } from './PdfPages.js'

const textLayer = vi.hoisted(() => ({ cancel: vi.fn() }))

vi.mock('pdfjs-dist', () => ({
  TextLayer: class {
    container: HTMLElement
    cancel = textLayer.cancel
    constructor({ container }: { container: HTMLElement }) {
      this.container = container
    }
    render() {
      this.container.append('Selectable text')
      return Promise.resolve()
    }
  },
}))

const PANE = { width: 595, height: 900 }
const PAGE_COUNT = 50

type RenderResult = { promise: Promise<void>; cancel: () => void }

function fakeDocument({
  annotations = [] as object[],
  renderPage = (): RenderResult => ({ promise: Promise.resolve(), cancel: vi.fn() }),
} = {}) {
  const renderSpy = vi.fn(renderPage)
  const cleanup = vi.fn()
  const getPage = vi.fn((pageNumber: number) =>
    Promise.resolve({
      pageNumber,
      userUnit: 1,
      getViewport: ({ scale }: { scale: number }) => ({
        width: 595 * scale,
        height: 842 * scale,
        convertToViewportPoint: (x: number, y: number) => [x, y],
      }),
      getAnnotations: () => Promise.resolve(pageNumber === 1 ? annotations : []),
      streamTextContent: () => ({}),
      render: renderSpy,
      cleanup,
    }),
  )
  const document = { numPages: PAGE_COUNT, getPage } as unknown as PDFDocumentProxy
  return { document, getPage, renderSpy, cleanup }
}

const show = (document: PDFDocumentProxy) =>
  render(<PdfPages document={document} labels={resolveLabels()} />)

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(PANE.width)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(PANE.height)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(PANE.width)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(PANE.height)
  HTMLElement.prototype.scrollTo = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    },
  )
  vi.stubGlobal('matchMedia', () => new EventTarget())
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('PdfPages', () => {
  test('draws the pages in view and leaves the rest alone', async () => {
    const { document, getPage, renderSpy } = fakeDocument()
    const { container } = show(document)

    expect(await screen.findByRole('group', { name: 'Page 1 of 50' })).toBeInTheDocument()
    await waitFor(() => expect(container.querySelector('canvas')).toBeInTheDocument())
    expect(await screen.findAllByText('Selectable text')).not.toHaveLength(0)
    expect(renderSpy).toHaveBeenCalled()
    expect(new Set(getPage.mock.calls.map(([page]) => page)).size).toBeLessThan(5)
  })

  test('stops drawing and frees the page on unmount', async () => {
    const cancel = vi.fn()
    const { document, renderSpy, cleanup } = fakeDocument({
      renderPage: () => ({ promise: new Promise(() => undefined), cancel }),
    })
    const { unmount } = show(document)
    await waitFor(() => expect(renderSpy).toHaveBeenCalled())

    unmount()
    expect(cancel).toHaveBeenCalled()
    expect(cleanup).toHaveBeenCalled()
    expect(textLayer.cancel).toHaveBeenCalled()
  })

  test('says so when a page cannot be drawn', async () => {
    const { document } = fakeDocument({
      renderPage: () => ({ promise: Promise.reject(new Error('broken')), cancel: vi.fn() }),
    })
    show(document)

    expect((await screen.findAllByText('This page could not be displayed.'))[0]).toBeVisible()
  })

  test('says so when a page cannot be read', async () => {
    const document = {
      numPages: 1,
      getPage: () => Promise.reject(new Error('broken')),
    } as unknown as PDFDocumentProxy
    show(document)

    expect(await screen.findByText('This page could not be displayed.')).toBeVisible()
  })

  test('opens web links in a new tab and scrolls to linked pages', async () => {
    const { document } = fakeDocument({
      annotations: [
        { subtype: 'Link', id: 'a', rect: [0, 0, 9, 9], url: 'https://example.com/' },
        { subtype: 'Link', id: 'b', rect: [0, 0, 9, 9], dest: [29] },
      ],
    })
    show(document)

    const link = await screen.findByRole('link', { name: 'https://example.com/' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    const scrollTo = vi.mocked(HTMLElement.prototype.scrollTo)
    scrollTo.mockClear()
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Go to page 30' }))
    })
    expect(scrollTo).toHaveBeenCalled()
  })
})
