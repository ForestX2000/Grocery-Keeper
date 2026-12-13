import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface DialogProps {
  label: string
  className: string
  children: ReactNode
  onClose: () => void
  closeOnEscape?: boolean
  closeOnOverlayClick?: boolean
}

export function Dialog({ label, className, children, onClose, closeOnEscape = true, closeOnOverlayClick = true }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={event => {
        event.preventDefault()
        if (closeOnEscape) onClose()
      }}
      onClick={event => {
        if (!closeOnOverlayClick || event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
          onClose()
        }
      }}
    >
      {children}
    </dialog>
  )
}
