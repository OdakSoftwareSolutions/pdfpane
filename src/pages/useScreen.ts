import { type RefObject, useEffect, useLayoutEffect, useState } from 'react'

/** Width inside an element, without its scrollbar. `0` until it has been measured. */
export function useInnerWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return undefined

    const measure = () => setWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return width
}

/** Follows browser zoom and moves between screens. */
export function usePixelRatio(): number {
  const [ratio, setRatio] = useState(() => window.devicePixelRatio)

  useEffect(() => {
    const update = () => setRatio(window.devicePixelRatio)
    const query = window.matchMedia(`(resolution: ${ratio}dppx)`)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [ratio])

  return ratio
}
