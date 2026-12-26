import { describe, expect, test } from 'vitest'
import { isPdfUrlAllowed } from './pdfUrl.js'

describe('isPdfUrlAllowed', () => {
  test.each([
    'https://example.com/report.pdf',
    'http://example.com/report.pdf',
    'blob:https://example.com/0f3c',
    '/files/report.pdf',
    'report.pdf?version=2',
    '//cdn.example.com/report.pdf',
  ])('allows %s', (url) => {
    expect(isPdfUrlAllowed(url)).toBe(true)
  })

  test.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<p>hi</p>',
    'file:///etc/passwd',
    'https://',
    '',
    '   ',
  ])('rejects %j', (url) => {
    expect(isPdfUrlAllowed(url)).toBe(false)
  })
})
