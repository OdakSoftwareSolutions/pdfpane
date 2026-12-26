# pdfpane

A customizable, reusable React component that displays a PDF from a URL.

> **Early development.** pdfpane does not render PDF pages yet and is not on npm. Today the
> component checks the URL and links to the file. The API below may change before `0.1.0`.

## Usage

```tsx
import { PdfPane } from 'pdfpane'
import 'pdfpane/styles.css'

export function Invoice() {
  return <PdfPane url="https://example.com/invoice.pdf" style={{ height: 600 }} />
}
```

Works with React 18 and 19.

### Props

| Prop     | Type                     | Description                                                             |
| -------- | ------------------------ | ----------------------------------------------------------------------- |
| `url`    | `string`                 | Address of the PDF: absolute, relative or a `blob:` URL. Required.      |
| `labels` | `Partial<PdfPaneLabels>` | Replaces the built-in English texts: `viewer`, `openPdf`, `invalidUrl`. |

`ref`, `className`, `style` and any other `<section>` attribute go to the root element.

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
  --pdfpane-font: Georgia, serif;
}
```

## Roadmap

- **0.1.0:** page rendering with [PDF.js](https://mozilla.github.io/pdf.js/), loading and error
  states, request headers and credentials, page navigation, zoom, text selection, links, download,
  replaceable parts and hooks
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
