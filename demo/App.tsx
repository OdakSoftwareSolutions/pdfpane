import { useState } from 'react'
import { PdfPane } from '../src/index.js'

const INITIAL_URL = 'https://example.com/report.pdf'

export function App() {
  const [url, setUrl] = useState(INITIAL_URL)

  return (
    <main className="demo">
      <header className="demo-header">
        <h1>pdfpane</h1>
        <label className="demo-field">
          PDF address
          <input
            type="text"
            inputMode="url"
            spellCheck={false}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
      </header>
      <PdfPane url={url} className="demo-pane" />
    </main>
  )
}
