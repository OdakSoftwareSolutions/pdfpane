# pdfpane

A customizable, reusable React component that displays a PDF from a URL.

> **Alpha.** The API below may change before `0.1.0`. Page navigation, zoom and download buttons are
> not there yet. See the [roadmap](#roadmap).

- Sharp pages that fit the available width
- Selectable text and working links
- Only the pages in view are drawn, so long files stay light
- Progress, error and password screens

## Install

```bash
npm install pdfpane@alpha
```

## Usage

```tsx
import { PdfPane } from 'pdfpane'
import 'pdfpane/styles.css'

export function Invoice() {
  return <PdfPane url="https://example.com/invoice.pdf" style={{ height: 600 }} />
}
```

Works with React 18 and 19. The pages scroll inside the viewer, so give it a height. Without one it
grows up to the height of the window.

### Props

| Prop              | Type                     | Description                                                                                                     |
| ----------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `url`             | `string`                 | Address of the PDF: absolute, relative or a `blob:` URL. Required.                                              |
| `httpHeaders`     | `Record<string, string>` | Extra request headers, for example `Authorization`. Hides the "Open PDF" link, because a link cannot send them. |
| `withCredentials` | `boolean`                | Sends cookies with cross-origin requests.                                                                       |
| `labels`          | `PdfPaneLabelOverrides`  | Replaces any of the built-in English texts, including `errors` by kind.                                         |
| `workerSrc`       | `string`                 | Same-origin address of the PDF.js worker. See [Worker](#worker).                                                |
| `assetsUrl`       | `string`                 | Address of the extra PDF.js files. See [Extra files](#extra-files).                                             |

`ref`, `className`, `style` and any other `<section>` attribute go to the root element.

### Your own interface

`usePdfDocument` does the loading without any markup. It cancels the download and frees the memory
when the request changes or the component unmounts.

```tsx
import { usePdfDocument } from 'pdfpane'

function PageCount({ url }: { url: string }) {
  const { state, retry } = usePdfDocument(url)

  switch (state.status) {
    case 'loading':
      return <p>Loading…</p>
    case 'password':
      return <button onClick={() => state.submitPassword('secret')}>Unlock</button>
    case 'error':
      return <button onClick={retry}>Failed: {state.error.kind}. Try again</button>
    case 'ready':
      return <p>{state.document.numPages} pages</p>
  }
}
```

`state.document` is a PDF.js `PDFDocumentProxy`. `state.error.kind` is one of:

| Kind          | Meaning                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| `invalid-url` | The URL is empty, malformed or uses an unsupported protocol             |
| `not-found`   | The server answered 404 or 410                                          |
| `forbidden`   | The server answered 401 or 403                                          |
| `network`     | No readable answer: offline, unreachable server or missing CORS headers |
| `invalid-pdf` | The file is not a readable PDF                                          |
| `worker`      | The PDF.js worker could not be loaded                                   |
| `unknown`     | Anything else. `state.error.cause` holds the original error             |

### PDFs on another domain

The browser only lets pdfpane read a PDF from another domain if that server allows it with CORS
headers such as `Access-Control-Allow-Origin`. If you cannot change the server, serve the file
through your own backend and pass that address as `url`.

### Worker

PDF.js parses files in a web worker. Vite and Next.js (Turbopack and webpack) bundle it without any
setup. If your setup does not, copy `pdfjs-dist/build/pdf.worker.min.mjs` to your own site and pass
its address as `workerSrc`. It has to come from the same `pdfjs-dist` version that pdfpane uses.

### Extra files

Most PDFs need nothing else. PDF.js uses extra files for some scanned images (JPEG 2000 and JBIG2),
some color profiles, and Chinese, Japanese and Korean text whose fonts are not in the PDF. To
support those, copy the `cmaps`, `iccs`, `standard_fonts` and `wasm` folders of `pdfjs-dist` to your
site, for example to `public/pdfjs`, and pass their address:

```tsx
<PdfPane url="/scan.pdf" assetsUrl="/pdfjs" />
```

### Theming

Set the CSS variables on your own class. The built-in rules have zero specificity, so your class
always wins.

```css
.my-pane {
  --pdfpane-background: #14171a;
  --pdfpane-text: #f2f4f5;
  --pdfpane-accent: #8ec5ff;
  --pdfpane-error: #ff9d96;
  --pdfpane-radius: 0;
  --pdfpane-page-shadow: none;
  --pdfpane-font: Georgia, serif;
}
```

## Roadmap

- **0.1.0:** page navigation, zoom, download and replaceable parts
- **0.2.0:** search, thumbnails, rotation, printing and fullscreen

Annotations, form filling and signatures are out of scope.

## Development

Requires Node.js 24.

```bash
npm install
npm run dev
```

| Command                 | What it does                                |
| ----------------------- | ------------------------------------------- |
| `npm run coverage`      | Unit tests, with an 80% coverage minimum    |
| `npm run test:e2e`      | Browser tests in Chromium, Firefox, WebKit  |
| `npm run lint`          | Lint                                        |
| `npm run typecheck`     | Type check                                  |
| `npm run format`        | Format all files                            |
| `npm run build`         | Build the package into `dist`               |
| `npm run check:package` | Check the built package's exports and types |

Run `npx playwright install` once before the browser tests.

## License

[MIT](LICENSE)
