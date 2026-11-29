import type { AdvisorService, Appointment, AppointmentFormat, Conversation, CreateAppointmentInput, SendMessageInput, UpdateAppointmentInput } from '../types'
import { createInitialAppointments, createInitialConversations, mockAdvisor } from '../data/advisor.mock.ts'
import { getParisDateKey, isBookableDate, slotsForDate } from '../utils/calendarUtils.ts'

export interface MockAdvisorServiceOptions {
  delayMs?: number
  failReads?: boolean
  failMessages?: boolean
  failAppointments?: boolean
}

const copy = <T,>(value: T): T => structuredClone(value)
const minutes = (time: string) => { const [hour, minute] = time.split(':').map(Number); return hour * 60 + minute }
const overlaps = (start: string, duration: number, otherStart: string, otherDuration: number) => minutes(start) < minutes(otherStart) + otherDuration && minutes(otherStart) < minutes(start) + duration

export class MockAdvisorService implements AdvisorService {
  private readonly options: MockAdvisorServiceOptions
  private appointments: Appointment[] = []
  private conversations: Conversation[] = []
  private readonly requestResults = new Map<string, Appointment>()
  private sequence = 1

  constructor(options: MockAdvisorServiceOptions = {}) {
    this.options = options
    this.reset()
  }

  reset() {
    this.appointments = copy(createInitialAppointments())
    this.conversations = copy(createInitialConversations())
    this.requestResults.clear()
    this.sequence = 1
  }

  private async wait(domain: 'read' | 'appointment' | 'message') {
    await new Promise<void>((resolve) => setTimeout(resolve, this.options.delayMs ?? 80))
    if ((domain === 'read' && this.options.failReads) || (domain === 'appointment' && this.options.failAppointments) || (domain === 'message' && this.options.failMessages)) {
      throw new Error('Le service est momentanément indisponible. Réessayez dans quelques instants.')
    }
  }

  async getAdvisor() { await this.wait('read'); return copy(mockAdvisor) }

  async getAppointments() {
    await this.wait('read')
    const today = getParisDateKey()
    this.appointments = this.appointments.map((item) => item.status === 'confirmed' && item.date < today ? { ...item, status: 'completed' as const } : item)
    return copy([...this.appointments].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)))
  }

  async getAvailableSlots(date: string, format: AppointmentFormat, excludeAppointmentId?: string) {
    await this.wait('read')
    if (!isBookableDate(date)) return []
    const busy = this.appointments.filter((item) => item.id !== excludeAppointmentId && item.date === date && item.status === 'confirmed')
    return slotsForDate(date, format).filter((time) => !busy.some((item) => overlaps(time, 45, item.time, item.durationMinutes))).map((time) => ({ time, available: true }))
  }

  async getAvailableDates(year: number, month: number, format: AppointmentFormat, excludeAppointmentId?: string) {
    await this.wait('read')
    const count = new Date(Date.UTC(year, month + 1, 0, 12)).getUTCDate()
    const available: string[] = []
    for (let day = 1; day <= count; day += 1) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      if (!isBookableDate(date)) continue
      const busy = this.appointments.filter((item) => item.id !== excludeAppointmentId && item.date === date && item.status === 'confirmed')
      if (slotsForDate(date, format).some((time) => !busy.some((item) => overlaps(time, 45, item.time, item.durationMinutes)))) available.push(date)
    }
    return available
  }

  async createAppointment(input: CreateAppointmentInput, requestId?: string) {
    await this.wait('appointment')
    if (requestId && this.requestResults.has(requestId)) return copy(this.requestResults.get(requestId)!)
    const slots = await this.getAvailableSlots(input.date, input.format)
    if (!slots.some((slot) => slot.time === input.time)) throw new Error('Ce créneau vient d’être réservé. Choisissez-en un autre.')
    const id = `appointment-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${this.sequence}`}`
    const appointment = { ...copy(input), id, reference: `RDV-${new Date().getFullYear()}-${String(2000 + this.sequence++).slice(-4)}`, status: 'confirmed' as const, advisorId: mockAdvisor.id, createdAt: new Date().toISOString() }
    this.appointments.push(appointment)
    if (requestId) this.requestResults.set(requestId, appointment)
    return copy(appointment)
  }

  async updateAppointment(id: string, input: UpdateAppointmentInput) {
    await this.wait('appointment')
    const current = this.appointments.find((item) => item.id === id)
    if (!current || current.status !== 'confirmed') throw new Error('Ce rendez-vous ne peut plus être modifié.')
    const slots = await this.getAvailableSlots(input.date, input.format, id)
    if (!slots.some((slot) => slot.time === input.time)) throw new Error('Ce créneau vient d’être réservé. Choisissez-en un autre.')
    const updated = { ...current, ...copy(input) }
    this.appointments = this.appointments.map((item) => item.id === id ? updated : item)
    return copy(updated)
  }

  async cancelAppointment(id: string) {
    await this.wait('appointment')
    const current = this.appointments.find((item) => item.id === id)
    if (!current) throw new Error('Rendez-vous introuvable.')
    if (current.status !== 'confirmed') throw new Error('Ce rendez-vous ne peut plus être annulé.')
    const cancelled = { ...current, status: 'cancelled' as const }
    this.appointments = this.appointments.map((item) => item.id === id ? cancelled : item)
    return copy(cancelled)
  }

  async getConversations() { await this.wait('read'); return copy([...this.conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) }

  async markConversationRead(id: string) {
    await this.wait('message')
    this.conversations = this.conversations.map((item) => item.id === id ? { ...item, unread: false } : item)
  }

  async sendMessage(input: SendMessageInput) {
    await this.wait('message')
    const now = new Date().toISOString()
    const conversation: Conversation = {
      id: `conversation-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, reference: `MSG-${new Date().getFullYear()}-${String(8000 + this.sequence++).slice(-4)}`,
      subject: input.subject.trim(), category: input.category, status: 'awaiting', unread: false, createdAt: now, updatedAt: now,
      messages: [{ id: `message-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, author: 'client', text: input.text.trim(), sentAt: now, ...(input.attachment ? { attachment: copy(input.attachment) } : {}) }],
    }
    this.conversations.push(conversation)
    return copy(conversation)
  }

  async replyToConversation(conversationId: string, text: string) {
    await this.wait('message')
    const conversation = this.conversations.find((item) => item.id === conversationId)
    if (!conversation) throw new Error('Cette conversation est introuvable.')
    if (!text.trim()) throw new Error('Saisissez votre réponse avant de l’envoyer.')
    const message = { id: `message-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, author: 'client' as const, text: text.trim(), sentAt: new Date().toISOString() }
    this.conversations = this.conversations.map((item) => item.id === conversationId ? { ...item, status: 'awaiting', updatedAt: message.sentAt, messages: [...item.messages, message] } : item)
    return copy(message)
  }
}

export const defaultAdvisorService = new MockAdvisorService()
