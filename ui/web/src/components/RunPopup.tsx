import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

/** The frame of every run popup. What goes in it is RunParts.tsx. */
export function RunPopup({ title, sub, onClose, children, footer }: {
  title: string
  sub?: ReactNode
  onClose: () => void
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="scrim" onClick={onClose}>
      <motion.div
        className="modal runpop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-popup-title"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}
      >
        <div className="modal__head">
          <div className="modal__title" id="run-popup-title">{title}</div>
          {sub && <div className="modal__sub">{sub}</div>}
        </div>
        <div className="runpop__body">{children}</div>
        <div className="runpop__foot">{footer}</div>
      </motion.div>
    </div>
  )
}
