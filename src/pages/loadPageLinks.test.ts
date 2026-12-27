import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { describe, expect, test, vi } from 'vitest'
import { loadPageLinks } from './loadPageLinks.js'

const RECT = [10, 20, 60, 40]

function links(annotations: object[], document: object = {}) {
  const page = {
    getAnnotations: () => Promise.resolve(annotations),
    getViewport: () => ({
      width: 100,
      height: 200,
      convertToViewportPoint: (x: number, y: number) => [x, 200 - y],
    }),
  }
  return loadPageLinks(document as PDFDocumentProxy, page as unknown as PDFPageProxy)
}

const link = (props: object) => ({ subtype: 'Link', id: '1', rect: RECT, ...props })

describe('loadPageLinks', () => {
  test('places a web link relative to the page', async () => {
    const result = await links([link({ url: 'https://example.com/', overlaidText: ' Example ' })])

    expect(result).toEqual([
      {
        id: '1',
        text: 'Example',
        box: { left: '10%', top: '80%', width: '50%', height: '10%' },
        target: { url: 'https://example.com/' },
      },
    ])
  })

  test('uses the address when the link covers no text', async () => {
    expect(await links([link({ url: 'mailto:a@example.com' })])).toMatchObject([
      { text: 'mailto:a@example.com' },
    ])
  })

  test.each([
    { url: 'javascript:alert(1)' },
    { url: 'ftp://example.com/' },
    { unsafeUrl: 'file:///etc/passwd' },
    { subtype: 'Widget', url: 'https://example.com/' },
    {},
  ])('ignores %j', async (props) => {
    expect(await links([link(props)])).toEqual([])
  })

  test('resolves links to other pages', async () => {
    const ref = { num: 7, gen: 0 }
    const document = {
      getDestination: vi.fn(() => Promise.resolve([ref])),
      getPageIndex: vi.fn(() => Promise.resolve(4)),
    }
    const result = await links(
      [link({ dest: 'chapter' }), link({ dest: [ref] }), link({ dest: [2] })],
      document,
    )

    expect(result.map(({ target }) => target)).toEqual([
      { pageNumber: 5 },
      { pageNumber: 5 },
      { pageNumber: 3 },
    ])
    expect(document.getDestination).toHaveBeenCalledExactlyOnceWith('chapter')
  })

  test('drops links to pages that do not exist', async () => {
    const document = {
      getDestination: () => Promise.resolve(null),
      getPageIndex: () => Promise.reject(new Error('missing')),
    }
    expect(
      await links([link({ dest: 'gone' }), link({ dest: [{ num: 1, gen: 0 }] })], document),
    ).toEqual([])
  })
})
