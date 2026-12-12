import React from 'react'
import { ArrowLeft, Loader2 } from 'lucide-react'

/** MotorGas logo: the real /logo.png (checkin/public/logo.png) if present, else the /logo.svg redraw. */
export const Logo: React.FC<{ className?: string }> = ({ className = 'h-12 w-12' }) => {
  const [src, setSrc] = React.useState('/logo.png')
  return (
    <img
      src={src}
      alt="MotorGas"
      onError={() => src !== '/logo.svg' && setSrc('/logo.svg')}
      className={`rounded-xl bg-white object-contain p-1 ${className}`}
    />
  )
}

export const Brand = () => (
  <div className="flex flex-col items-center gap-3 text-white">
    <Logo className="h-24 w-24 shadow-lg" />
    <div className="text-sm font-medium text-brand-50">Staff check-in</div>
  </div>
)

export const Spinner: React.FC<{ className?: string }> = ({ className = 'py-16' }) => (
  <div className={`flex justify-center ${className}`}><Loader2 className="h-7 w-7 animate-spin text-brand-700" /></div>
)

export const ErrorBox: React.FC<{ message: string }> = ({ message }) => (
  <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>
)

/** Layout for the inner pages: red header with a back button and title. */
export const PageShell: React.FC<{ title: string; onBack: () => void; children: React.ReactNode; right?: React.ReactNode }> = ({
  title, onBack, children, right,
}) => (
  <div className="min-h-screen bg-gray-100 pb-10">
    <header className="sticky top-0 z-10 bg-brand-700 px-3 py-3 text-white shadow">
      <div className="mx-auto flex max-w-md items-center gap-2">
        <button onClick={onBack} className="rounded-full p-2 hover:bg-white/15" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="flex-1 text-base font-semibold">{title}</h1>
        {right}
      </div>
    </header>
    <main className="mx-auto max-w-md space-y-4 px-4 pt-4">{children}</main>
  </div>
)
