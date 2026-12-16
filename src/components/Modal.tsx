import { ReactNode } from 'react'
export default function Modal({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="fixed inset-0 z-10 grid place-items-center bg-black/30 p-4" onClick={onClose}>
    <div className={`max-h-[90vh] w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} overflow-auto rounded-2xl bg-white/95 shadow-2xl backdrop-blur p-6`} onClick={e => e.stopPropagation()}>{children}</div></div>
}
