import React, { useEffect, useState } from 'react'
import { Download, Share, PlusSquare, X } from 'lucide-react'

/* ── Installing the app (PWA) ── */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  // Chrome / Edge / Android: the browser hands us the install prompt to show when we like.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

/** Register the service worker (production only, so the dev server never serves stale files). */
export function registerServiceWorker() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    })
  }
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const DISMISS_KEY = 'mg_install_dismissed'

function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])
  return {
    installed: isStandalone(),
    canPrompt: !!deferred,
    ios: isIos(),
    prompt: async () => {
      if (!deferred) return
      await deferred.prompt()
      await deferred.userChoice.catch(() => undefined)
      deferred = null
      notify()
    },
  }
}

const IosSteps: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-8 shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-900">Install MotorGas Staff</h2>
        <button onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
      <ol className="space-y-3 text-sm text-gray-700">
        <li className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">1</span>
          <span>Tap the <Share className="inline h-4 w-4 align-text-bottom text-sky-600" /> <b>Share</b> button in Safari</span>
        </li>
        <li className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">2</span>
          <span>Choose <PlusSquare className="inline h-4 w-4 align-text-bottom" /> <b>Add to Home Screen</b></span>
        </li>
        <li className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">3</span>
          <span>Tap <b>Add</b>. MotorGas will appear on your home screen.</span>
        </li>
      </ol>
    </div>
  </div>
)

/** "Install app" card. Hidden once installed, when the browser can't install, or after "Not now". */
export const InstallCard: React.FC = () => {
  const { installed, canPrompt, ios, prompt } = useInstall()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')
  const [showIos, setShowIos] = useState(false)

  if (installed || dismissed || (!canPrompt && !ios)) return null

  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-brand-100">
        <img src="/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-xl ring-1 ring-gray-100" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-gray-900">Install the app</div>
          <div className="text-xs text-gray-500">Open MotorGas from your home screen</div>
        </div>
        <button
          onClick={() => { localStorage.setItem(DISMISS_KEY, '1'); setDismissed(true) }}
          className="shrink-0 px-1 text-xs text-gray-400 hover:text-gray-600"
        >
          Not now
        </button>
        <button
          onClick={() => (canPrompt ? prompt() : setShowIos(true))}
          className="flex shrink-0 items-center gap-1 rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          <Download className="h-4 w-4" /> Install
        </button>
      </div>
      {showIos && <IosSteps onClose={() => setShowIos(false)} />}
    </>
  )
}
