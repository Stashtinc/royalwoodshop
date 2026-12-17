import { useEffect, useRef, useState } from 'react'

/**
 * A wide table with a horizontal scrollbar above and below it. The two bars move together,
 * so a mouse user can scroll sideways from either end of a long list.
 */
export default function TableScroll({ className = '', children }) {
  const bodyRef = useRef(null)
  const topRef = useRef(null)
  const [width, setWidth] = useState(0)

  // The top bar's inner strip must be as wide as the table, so it scrolls the same distance.
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return undefined
    const measure = () => setWidth(body.scrollWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(body)
    if (body.firstElementChild) ro.observe(body.firstElementChild)
    return () => ro.disconnect()
  }, [])

  const fromTop = () => { if (bodyRef.current && topRef.current) bodyRef.current.scrollLeft = topRef.current.scrollLeft }
  const fromBody = () => { if (bodyRef.current && topRef.current) topRef.current.scrollLeft = bodyRef.current.scrollLeft }

  return (
    <div className={className}>
      <div ref={topRef} onScroll={fromTop} className="table-scroll-x" aria-hidden="true">
        <div style={{ width, height: 1 }} />
      </div>
      <div ref={bodyRef} onScroll={fromBody} className="table-scroll-x">
        {children}
      </div>
    </div>
  )
}
