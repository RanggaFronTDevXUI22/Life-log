import { useLayoutEffect, useRef } from 'react'

// Textarea yang tingginya mengikuti isi, tanpa scroll di dalam kotak
export default function AutoText({ value, onChange, className = '', ...rest }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={onChange}
      className={`block w-full resize-none overflow-hidden ${className}`}
      {...rest}
    />
  )
}