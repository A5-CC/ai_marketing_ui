import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function Dialog({ title, onClose, wide = false, children }) {
  const panel = useRef(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const opener = document.activeElement
    panel.current?.focus()
    function onKeyDown(event) { if (event.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      opener?.focus?.()
    }
  }, [])

  return createPortal(
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={wide ? 'dialog wide' : 'dialog'} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <button type="button" className="dialog-close" aria-label="Close" onClick={onClose}>×</button>
        <h2>{title}</h2>
        {children}
      </section>
    </div>,
    document.body
  )
}
