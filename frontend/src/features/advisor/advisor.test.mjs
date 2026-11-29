import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MockAdvisorService } from './services/advisor.service.ts'
import { parseGenerativeUICommand } from '../../generative/validation.ts'
import { appointmentReasons, validateAppointmentDraft, validateAttachment, validateContactMessage } from './utils/appointmentValidation.ts'
import { appointmentSlots, createAppointmentIcs, getParisDateKey, getWeekday, isBookableDate, makeDateKey, slotsForDate } from './utils/calendarUtils.ts'

async function nextAvailableDate(service, format) {
  const [currentYear, currentMonth] = getParisDateKey().split('-').map(Number)
  for (let offset = 0; offset < 4; offset += 1) {
    const month = new Date(Date.UTC(currentYear, currentMonth - 1 + offset, 1, 12))
    const dates = await service.getAvailableDates(month.getUTCFullYear(), month.getUTCMonth(), format)
    if (dates.length) return { date: dates[0], year: month.getUTCFullYear(), month: month.getUTCMonth() }
  }
  throw new Error('No future availability found in the mock schedule.')
}

test('GenUI strictly accepts the advisor module and its supported starting views', () => {
  const views = ['overview', 'booking', 'messages', 'contact', 'appointments']
  assert.deepEqual(parseGenerativeUICommand({ type: 'advisor-management' }), { type: 'advisor-management' })
  for (const initialView of views) assert.deepEqual(parseGenerativeUICommand({ type: 'advisor-management', props: { initialView } }), { type: 'advisor-management', props: { initialView } })
  for (const command of [
    { type: 'advisor-management', props: { initialView: 'home' } },
    { type: 'advisor-management', props: { service: {} } },
    { type: 'advisor-management', props: [] },
    { type: 'advisor-management', unexpected: true },
    { type: 'advisor-management', props: { initialView: 'overview', extra: true } },
  ]) assert.equal(parseGenerativeUICommand(command), null)
})

test('future Paris availability skips closed weekdays and validation rejects unavailable dates and times', async () => {
  const service = new MockAdvisorService({ delayMs: 0 })
  const today = getParisDateKey()
  const first = await nextAvailableDate(service, 'agency')
  const dates = await service.getAvailableDates(first.year, first.month, 'agency')
  assert.ok(dates.every((date) => date > today && isBookableDate(date) && getWeekday(date) >= 2 && getWeekday(date) <= 6))
  assert.ok(dates.length > 0)
  assert.ok(slotsForDate(dates[0], 'agency').length > 0)
  assert.deepEqual(validateAppointmentDraft({ reason: appointmentReasons[0], format: 'agency', date: today, time: '09:00' }, ['09:00']), ['Choisissez une date future disponible.'])
  assert.ok(validateAppointmentDraft({ reason: appointmentReasons[0], format: 'agency', date: dates[0], time: '99:99' }, []).some((error) => error.includes('créneau')))
})

test('appointments can be created idempotently, updated and cancelled while cancellation remains in history', async () => {
  const service = new MockAdvisorService({ delayMs: 0 })
  const { date, year, month } = await nextAvailableDate(service, 'agency')
  const time = (await service.getAvailableSlots(date, 'agency'))[0].time
  const input = { reason: appointmentReasons[0], format: 'agency', date, time, durationMinutes: 45, notes: 'Préparer les documents utiles' }
  const created = await service.createAppointment(input, 'retry-safe-request')
  assert.equal((await service.createAppointment(input, 'retry-safe-request')).id, created.id)
  assert.equal((await service.getAppointments()).filter((item) => item.id === created.id).length, 1)

  const remaining = (await service.getAvailableSlots(date, 'agency')).map((slot) => slot.time)
  const selectedMinutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  const reserved = appointmentSlots.filter((slot) => {
    const slotMinutes = Number(slot.slice(0, 2)) * 60 + Number(slot.slice(3))
    return slotMinutes < selectedMinutes + 45 && selectedMinutes < slotMinutes + 45
  })
  assert.ok(reserved.every((slot) => !remaining.includes(slot)), 'overlapping 45-minute slots are removed from availability')
  const { date: updateDate } = await nextAvailableDate(service, 'video')
  const updateTime = (await service.getAvailableSlots(updateDate, 'video'))[0].time
  const updated = await service.updateAppointment(created.id, { ...input, date: updateDate, time: updateTime, format: 'video' })
  assert.equal(updated.format, 'video')
  const cancelled = await service.cancelAppointment(created.id)
  assert.equal(cancelled.status, 'cancelled')
  assert.equal((await service.getAppointments()).find((item) => item.id === created.id)?.status, 'cancelled')
})

test('message filters can use seeded unread data; replies stay client-authored and no response is generated', async () => {
  const service = new MockAdvisorService({ delayMs: 0 })
  const conversations = await service.getConversations()
  const unread = conversations.find((item) => item.unread)
  assert.ok(unread)
  await service.markConversationRead(unread.id)
  const reply = await service.replyToConversation(unread.id, 'Merci pour ces informations.')
  assert.equal(reply.author, 'client')
  const after = (await service.getConversations()).find((item) => item.id === unread.id)
  assert.equal(after?.messages.length, unread.messages.length + 1)
  assert.ok(after?.messages.every((message) => message.author === 'client' || message.author === 'advisor'))
  assert.equal(after?.messages.at(-1)?.author, 'client')
  const sent = await service.sendMessage({ category: 'Comptes', subject: 'Question', text: 'Bonjour, pouvez-vous me rappeler ?' })
  assert.equal(sent.status, 'awaiting')
  assert.deepEqual(sent.messages.map((message) => message.author), ['client'])
})

test('contact and attachment validations enforce required fields, supported files and the size limit', () => {
  assert.deepEqual(validateContactMessage('', '', ''), { category: 'Choisissez un objet pour votre demande.', subject: 'Saisissez le sujet de votre message.', text: 'Saisissez votre message.' })
  assert.deepEqual(validateContactMessage('Compte', 'Solde', 'Bonjour'), {})
  assert.equal(validateAttachment({ name: 'releve.pdf', type: 'application/pdf', size: 5 * 1024 * 1024 }), null)
  assert.match(validateAttachment({ name: 'archive.zip', type: 'application/zip', size: 100 }) ?? '', /Formats autorisés/)
  assert.match(validateAttachment({ name: 'photo.jpg', type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 }) ?? '', /5 Mo/)
})

test('calendar export is a valid iCalendar event with Paris local time converted to UTC', () => {
  const date = getParisDateKey().split('-').map(Number)
  const nextYearDate = makeDateKey(date[0], date[1] - 1, date[2])
  const content = createAppointmentIcs({ reference: 'RDV-TEST', reason: 'Gestion des comptes', date: nextYearDate, time: '10:30', durationMinutes: 45, format: 'En agence', advisor: 'Marc Dupont' })
  assert.match(content, /^BEGIN:VCALENDAR\r\n/)
  assert.match(content, /X-WR-TIMEZONE:Europe\/Paris/)
  assert.match(content, /DTSTART:\d{8}T\d{6}Z/)
  assert.match(content, /SUMMARY:Gestion des comptes/)
  assert.match(content, /END:VCALENDAR\r\n$/)
})
