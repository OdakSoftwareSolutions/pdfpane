import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import type { PdfPaneLabels } from './labels.js'

interface PasswordFormProps {
  isRetry: boolean
  labels: PdfPaneLabels
  onSubmit: (password: string) => void
}

export function PasswordForm({ isRetry, labels, onSubmit }: PasswordFormProps) {
  const [password, setPassword] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const errorId = useId()

  // The form was replaced by the loading message, so the reader has lost their place in it.
  useEffect(() => {
    if (isRetry) inputRef.current?.focus()
  }, [isRetry])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(password)
  }

  return (
    <form className="pdfpane-password" onSubmit={handleSubmit}>
      <p className="pdfpane-message">{labels.passwordPrompt}</p>
      <label htmlFor={inputId}>{labels.password}</label>
      <input
        ref={inputRef}
        id={inputId}
        className="pdfpane-input"
        type="password"
        autoComplete="off"
        required
        value={password}
        aria-invalid={isRetry}
        aria-describedby={isRetry ? errorId : undefined}
        onChange={(event) => setPassword(event.target.value)}
      />
      {isRetry && (
        <p id={errorId} className="pdfpane-error" role="alert">
          {labels.passwordIncorrect}
        </p>
      )}
      <button className="pdfpane-button" type="submit">
        {labels.passwordSubmit}
      </button>
    </form>
  )
}
