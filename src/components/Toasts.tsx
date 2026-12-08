import React from 'react'
import { useApp } from '../store/AppContext'
import { cx } from '../lib/format'

export default function Toasts() {
  const { toasts } = useApp()
  if (toasts.length === 0) return null
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4">
      {toasts.map((t) => (
        <div key={t.id} role="status"
          className={cx(
            'pointer-events-auto rounded-2xl border px-4 py-2.5 text-center text-[12.5px] font-bold shadow-card backdrop-blur',
            t.kind === 'ok' ? 'border-brand-700/30 bg-brand-900/95 text-saffron-300' : 'border-red-900/20 bg-red-700/95 text-white',
          )}>
          {t.text}
        </div>
      ))}
    </div>
  )
}
