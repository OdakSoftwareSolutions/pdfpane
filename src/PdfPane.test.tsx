import { act, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { PdfPane } from './PdfPane.js'
import type { PdfRequest } from './lib/loadPdf.js'
import {
  type PdfDocumentState,
  PdfLoadError,
  type PdfLoadErrorKind,
} from './lib/pdfDocumentState.js'

interface Load {
  request: PdfRequest
  emit: (state: PdfDocumentState) => void
  cancel: () => void
}

const loads = vi.hoisted((): Load[] => [])

vi.mock('./lib/loadPdf.js', () => ({
  loadPdf: (request: PdfRequest, onChange: Load['emit']) => {
    const cancel = vi.fn()
    loads.push({ request, emit: onChange, cancel })
    return cancel
  },
}))

vi.mock('./pages/PdfPages.js', () => ({ PdfPages: () => <div data-testid="pages" /> }))

const PDF_URL = 'https://example.com/report.pdf'

function emit(state: PdfDocumentState) {
  act(() => loads.at(-1)?.emit(state))
}

const ready = (numPages: number): PdfDocumentState => ({
  status: 'ready',
  document: { numPages } as PDFDocumentProxy,
})

const failed = (kind: PdfLoadErrorKind): PdfDocumentState => ({
  status: 'error',
  error: new PdfLoadError(kind),
})

beforeEach(() => {
  loads.length = 0
})

describe('PdfPane', () => {
  test('shows loading, progress and then the page count', () => {
    render(<PdfPane url={PDF_URL} />)

    expect(screen.getByRole('region', { name: 'PDF viewer' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading PDF')
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('value')

    emit({ status: 'loading', progress: { loaded: 25, total: 100 } })
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '0.25')

    emit(ready(3))
    expect(screen.getByRole('status')).toHaveTextContent('3 pages')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByTestId('pages')).toBeInTheDocument()
  })

  test.each<[PdfLoadErrorKind, string]>([
    ['invalid-url', 'This PDF address cannot be opened.'],
    ['not-found', 'This PDF could not be found.'],
    ['forbidden', 'You do not have access to this PDF.'],
    ['network', 'The PDF could not be downloaded.'],
    ['invalid-pdf', 'This file is not a valid PDF.'],
    ['worker', 'The PDF viewer could not start.'],
    ['unknown', 'The PDF could not be loaded.'],
  ])('explains a %s error', (kind, message) => {
    render(<PdfPane url={PDF_URL} />)
    emit(failed(kind))

    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })

  test('loads again after "Try again"', () => {
    render(<PdfPane url={PDF_URL} />)
    emit(failed('network'))
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(loads).toHaveLength(2)
    expect(screen.getByRole('status')).toHaveTextContent('Loading PDF')
  })

  test('offers neither a retry nor a link for an unsafe URL', () => {
    render(<PdfPane url="javascript:alert(1)" />)
    emit(failed('invalid-url'))

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('submits a password and focuses the field after a wrong one', () => {
    const submitPassword = vi.fn()
    render(<PdfPane url={PDF_URL} />)
    emit({ status: 'password', isRetry: false, submitPassword })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(submitPassword).toHaveBeenCalledWith('secret')

    emit({ status: 'loading', progress: null })
    emit({ status: 'password', isRetry: true, submitPassword })
    expect(screen.getByRole('alert')).toHaveTextContent('That password is not correct.')
    expect(screen.getByLabelText('Password')).toHaveFocus()
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })

  test('cancels the old load and drops its result when the URL changes', () => {
    const { rerender, unmount } = render(<PdfPane url={PDF_URL} />)
    emit(ready(3))

    rerender(<PdfPane url="/other.pdf" />)
    expect(loads[0]?.cancel).toHaveBeenCalledOnce()
    expect(loads[1]?.request.url).toBe('/other.pdf')
    expect(screen.getByRole('status')).toHaveTextContent('Loading PDF')

    unmount()
    expect(loads[1]?.cancel).toHaveBeenCalledOnce()
  })

  test('does not show a freed document after switching away and back', () => {
    const { rerender } = render(<PdfPane url={PDF_URL} />)
    emit(ready(3))

    rerender(<PdfPane url="/slow.pdf" />)
    rerender(<PdfPane url={PDF_URL} />)

    expect(loads).toHaveLength(3)
    expect(screen.getByRole('status')).toHaveTextContent('Loading PDF')
  })

  test('reloads only when the request really changes', () => {
    const { rerender } = render(<PdfPane url={PDF_URL} httpHeaders={{ 'X-Key': 'a' }} />)
    rerender(<PdfPane url={PDF_URL} httpHeaders={{ 'X-Key': 'a' }} className="new" />)
    expect(loads).toHaveLength(1)

    rerender(<PdfPane url={PDF_URL} httpHeaders={{ 'X-Key': 'b' }} withCredentials />)
    expect(loads).toHaveLength(2)
    expect(loads[1]?.request).toMatchObject({
      httpHeaders: { 'X-Key': 'b' },
      withCredentials: true,
    })
  })

  test('links to the PDF unless it needs request headers', () => {
    const { rerender } = render(<PdfPane url={PDF_URL} />)
    expect(screen.getByRole('link', { name: 'Open PDF' })).toHaveAttribute('href', PDF_URL)

    rerender(<PdfPane url={PDF_URL} httpHeaders={{ Authorization: 'Bearer x' }} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('replaces only the labels that are passed', () => {
    render(<PdfPane url={PDF_URL} labels={{ pageCount: (count) => `${count} sayfa` }} />)
    emit(ready(1))

    expect(screen.getByRole('status')).toHaveTextContent('1 sayfa')
    expect(screen.getByRole('link', { name: 'Open PDF' })).toBeInTheDocument()
  })

  test('passes className, style, ref and other attributes to the root element', () => {
    const ref = createRef<HTMLElement>()
    render(
      <PdfPane ref={ref} url={PDF_URL} className="custom" style={{ height: 480 }} id="invoice" />,
    )

    const root = screen.getByRole('region')
    expect(ref.current).toBe(root)
    expect(root).toHaveClass('pdfpane', 'custom')
    expect(root).toHaveStyle({ height: '480px' })
    expect(root).toHaveAttribute('id', 'invoice')
  })

  test('renders on the server without loading anything', () => {
    expect(renderToString(<PdfPane url="/report.pdf" />)).toContain('href="/report.pdf"')
    expect(loads).toHaveLength(0)
  })
})
