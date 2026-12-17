import { useEffect, useRef, useState } from 'react'

/**
 * A wide table with a horizontal scrollbar above it. The table body scrolls sideways too
 * (trackpad, Shift + wheel), but its own bar is hidden, since the list is infinite and a bar
 * at the bottom could never be reached.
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
    <div className={`group ${className}`}>
      {/* The top bar shows only while the table is hovered (or focused), and keeps its place so the layout does not jump */}
      <div ref={topRef} onScroll={fromTop} className="table-scroll-x opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100" style={{ height: 16 }} aria-hidden="true">
        <div style={{ width, height: 1 }} />
      </div>
      <div ref={bodyRef} onScroll={fromBody} className="table-scroll-body">
        {children}
      </div>
    </div>
  )
}
