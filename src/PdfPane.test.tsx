import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { PdfPane } from './PdfPane.js'

const PDF_URL = 'https://example.com/report.pdf'

describe('PdfPane', () => {
  test('renders a named region that links to the PDF', () => {
    render(<PdfPane url={PDF_URL} />)

    expect(screen.getByRole('region', { name: 'PDF viewer' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open PDF' })).toHaveAttribute('href', PDF_URL)
  })

  test('shows an error and no link when the URL is unsafe', () => {
    render(<PdfPane url="javascript:alert(1)" />)

    expect(screen.getByRole('alert')).toHaveTextContent('This PDF address cannot be opened.')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('replaces only the labels that are passed', () => {
    render(<PdfPane url={PDF_URL} labels={{ openPdf: "PDF'i aç" }} />)

    expect(screen.getByRole('link', { name: "PDF'i aç" })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'PDF viewer' })).toBeInTheDocument()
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

  test('renders on the server', () => {
    expect(renderToString(<PdfPane url="/report.pdf" />)).toContain('href="/report.pdf"')
  })
})
