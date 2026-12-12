import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Loader2, RefreshCw, RotateCcw, SwitchCamera, X } from 'lucide-react'

/**
 * Live camera capture. The photo is taken from the camera stream inside the page, so there is no file
 * picker and no way to choose an existing picture from the gallery. The name, time and label are
 * printed on the image.
 */
const MAX_WIDTH = 640 // plenty for a face; keeps the upload small (~40–80 KB)

const explainCameraError = (e: unknown): string => {
  const name = (e as DOMException)?.name
  if (!window.isSecureContext) return 'The camera only works on a secure (https://) address. Open the check-in app using its https link.'
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera access is blocked. Allow the camera for this site in your browser settings (tap the lock icon next to the address), then try again.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found on this device.'
  if (name === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.'
  return 'Could not start the camera. Please try again.'
}

export const CameraCapture: React.FC<{
  title: string
  stampLines: string[] // printed on the photo, e.g. name and time
  busyLabel?: string // shown while the parent submits
  onCancel: () => void
  onConfirm: (photo: Blob) => void
}> = ({ title, stampLines, busyLabel, onCancel, onConfirm }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facing, setFacing] = useState<'user' | 'environment'>('user')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)

  // Each start() gets a number; a camera that finishes opening after it is no longer wanted
  // (screen closed, camera switched, React re-mount) is switched off straight away.
  const generation = useRef(0)

  /** Turns the camera fully off (the camera light / indicator goes off). */
  const stop = useCallback(() => {
    generation.current += 1
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const start = useCallback(async (mode: 'user' | 'environment') => {
    stop()
    const mine = generation.current
    setReady(false)
    setError('')
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(explainCameraError(null))
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      })
      if (mine !== generation.current) {
        // No longer wanted: release it immediately.
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => undefined)
      }
      setReady(true)
    } catch (e) {
      if (mine === generation.current) setError(explainCameraError(e))
    }
  }, [stop])

  useEffect(() => {
    start(facing)
    return stop
  }, [facing, start, stop])

  // Also release the camera if the app is sent to the background or the page is closed.
  useEffect(() => {
    const off = () => {
      if (document.visibilityState !== 'hidden' || !streamRef.current) return
      stop()
      setReady(false)
      setError('The camera was turned off because you left the app. Tap Try again to take the photo.')
    }
    document.addEventListener('visibilitychange', off)
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('visibilitychange', off)
      window.removeEventListener('pagehide', stop)
    }
  }, [stop])

  // Free the preview URL when it changes / on close.
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url) }, [photo])

  const capture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth)
    const w = Math.round(video.videoWidth * scale)
    const h = Math.round(video.videoHeight * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    // Front camera preview is mirrored; save the photo the right way round.
    if (facing === 'user') {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, w, h)
    ctx.setTransform(1, 0, 0, 1, 0, 0)

    // Stamp: dark band at the bottom with name / time.
    const fontSize = Math.max(14, Math.round(w / 32))
    const pad = Math.round(fontSize * 0.6)
    const bandH = stampLines.length * (fontSize + 4) + pad * 2
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(0, h - bandH, w, bandH)
    ctx.fillStyle = '#fff'
    ctx.font = `600 ${fontSize}px system-ui, sans-serif`
    ctx.textBaseline = 'top'
    stampLines.forEach((line, i) => ctx.fillText(line, pad, h - bandH + pad + i * (fontSize + 4)))

    canvas.toBlob(
      (blob) => {
        if (!blob) return setError('Could not take the photo. Please try again.')
        stop() // freeze: release the camera while reviewing
        setPhoto({ blob, url: URL.createObjectURL(blob) })
      },
      'image/jpeg',
      0.7,
    )
  }

  const retake = () => {
    setPhoto(null)
    start(facing)
  }

  const busy = !!busyLabel

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={() => { stop(); onCancel() }} disabled={busy} className="rounded-full p-2 hover:bg-white/10 disabled:opacity-40" aria-label="Cancel">
          <X className="h-6 w-6" />
        </button>
        <div className="text-base font-semibold">{title}</div>
        {!photo && !error ? (
          <button onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} className="rounded-full p-2 hover:bg-white/10" aria-label="Switch camera">
            <SwitchCamera className="h-6 w-6" />
          </button>
        ) : <span className="w-10" />}
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {error ? (
          <div className="mx-6 max-w-sm rounded-xl bg-white/10 p-5 text-center text-sm">
            <p>{error}</p>
            <button onClick={() => start(facing)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 font-medium text-gray-900">
              <RefreshCw className="h-4 w-4" /> Try again
            </button>
          </div>
        ) : photo ? (
          <img src={photo.url} alt="Your photo" className="max-h-full max-w-full object-contain" />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={`max-h-full max-w-full object-contain ${facing === 'user' ? '-scale-x-100' : ''}`}
            />
            {!ready && <Loader2 className="absolute h-8 w-8 animate-spin text-white/70" />}
          </>
        )}
      </div>

      <div className="px-6 pb-8 pt-4">
        {photo ? (
          <div className="flex gap-3">
            <button onClick={retake} disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/15 py-4 text-base font-semibold disabled:opacity-40">
              <RotateCcw className="h-5 w-5" /> Retake
            </button>
            <button onClick={() => { stop(); onConfirm(photo.blob) }} disabled={busy} className="flex flex-[2] items-center justify-center gap-2 rounded-xl bg-emerald-600 py-4 text-base font-semibold disabled:opacity-70">
              {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> {busyLabel}</> : 'Use photo'}
            </button>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              onClick={capture}
              disabled={!ready}
              aria-label="Take photo"
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-white/20 active:scale-95 disabled:opacity-40"
            >
              <Camera className="h-8 w-8" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
