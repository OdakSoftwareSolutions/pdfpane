const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:', 'blob:'])

/** Only used to resolve relative URLs, so the check gives the same answer on the server. */
const PLACEHOLDER_BASE = 'http://localhost'

/** Rejects empty, malformed and script-capable URLs such as `javascript:` and `data:`. */
export function isPdfUrlAllowed(url: string): boolean {
  if (url.trim() === '') return false

  try {
    return ALLOWED_PROTOCOLS.has(new URL(url, PLACEHOLDER_BASE).protocol)
  } catch {
    return false
  }
}
