import type { AppointmentFormat } from '../types'

export const ADVISOR_TIME_ZONE = 'Europe/Paris'

export function getParisDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: ADVISOR_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!match) return null
  const [, y, m, d] = match
  const year = Number(y), month = Number(m), day = Number(d)
  const check = new Date(Date.UTC(year, month - 1, day, 12))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null
  return { year, month, day }
}

export function addParisDays(dateKey: string, amount: number): string {
  const date = parseDateKey(dateKey)
  if (!date) return getParisDateKey()
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + amount, 12))
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`
}

export function formatDateLong(dateKey: string, locale = 'fr-FR'): string {
  const date = parseDateKey(dateKey)
  if (!date) return dateKey
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(date.year, date.month - 1, date.day, 12)))
}

export function formatMonth(date: Date, locale = 'fr-FR'): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date)
}

export function makeDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getWeekday(dateKey: string): number {
  const date = parseDateKey(dateKey)
  return date ? new Date(Date.UTC(date.year, date.month - 1, date.day, 12)).getUTCDay() : 0
}

export function isBookableDate(dateKey: string, today = getParisDateKey()): boolean {
  const weekday = getWeekday(dateKey)
  return dateKey > today && weekday !== 0 && weekday !== 1
}

export const appointmentSlots = ['09:00', '09:30', '10:30', '11:15', '14:00', '15:30', '16:30']

export function slotsForDate(dateKey: string, format: AppointmentFormat): string[] {
  if (!isBookableDate(dateKey)) return []
  const weekday = getWeekday(dateKey)
  const day = parseDateKey(dateKey)?.day ?? 1
  let slots = appointmentSlots.filter((_, index) => (index + day + weekday) % 5 !== 0)
  if (format === 'video') slots = slots.filter((_, index) => index % 2 === 0 || index === 3)
  if (format === 'phone') slots = slots.filter((slot) => slot !== '11:15')
  return slots
}

export function parisDateTimeToUtc(dateKey: string, time: string): Date {
  const parsed = parseDateKey(dateKey)
  if (!parsed || !/^\d{2}:\d{2}$/.test(time)) return new Date(NaN)
  const [hour, minute] = time.split(':').map(Number)
  const expected = Date.UTC(parsed.year, parsed.month - 1, parsed.day, hour, minute)
  let guess = expected
  for (let i = 0; i < 4; i += 1) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: ADVISOR_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess))
    const v = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
    const actualAsUtc = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'))
    guess += expected - actualAsUtc
  }
  return new Date(guess)
}

export function createAppointmentIcs(input: { reference: string; reason: string; date: string; time: string; durationMinutes: number; format: string; advisor: string }): string {
  const start = parisDateTimeToUtc(input.date, input.time)
  const end = new Date(start.getTime() + input.durationMinutes * 60_000)
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SoprIA//Advisor Appointments//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-TIMEZONE:Europe/Paris', 'BEGIN:VEVENT', `UID:${escape(input.reference)}@sopria.local`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${escape(input.reason)}`, `DESCRIPTION:${escape(`Entretien avec ${input.advisor} · ${input.format} · ${input.reference}`)}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
}
