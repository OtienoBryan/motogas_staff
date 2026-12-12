/* Time helpers. The server sends 'YYYY-MM-DD HH:mm:ss' Nairobi wall-clock strings. */

export const timeOf = (s: string | null) => (s ? s.slice(11, 16) : '—')

export const dayOf = (s: string | null) =>
  s ? new Date(`${s.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : ''

export const dateOf = (k: string) =>
  new Date(`${k.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export const minutesBetween = (a: string, b: string) =>
  Math.max(0, Math.round((new Date(b.replace(' ', 'T')).getTime() - new Date(a.replace(' ', 'T')).getTime()) / 60000))

export const fmtDuration = (mins: number) => `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`

/** Day counts can be 0.5 (half days): show "1.5", not "1.5000001". */
export const fmtDays = (n: number) => String(Math.round(n * 10) / 10)

/** 'YYYY-MM-DD HH:mm' in Nairobi time, for the photo stamp. */
export const nairobiStamp = () => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date()).map((x) => [x.type, x.value]),
  )
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`
}

/** 'YYYY-MM' of the current Nairobi month. */
export const currentMonth = () => nairobiStamp().slice(0, 7)

export const monthLabel = (m: string) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export const shiftMonth = (m: string, delta: number) => {
  const d = new Date(`${m}-01T00:00:00`)
  d.setMonth(d.getMonth() + delta)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
