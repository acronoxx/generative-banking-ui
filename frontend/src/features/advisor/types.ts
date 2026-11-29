export type AppointmentFormat = 'agency' | 'video' | 'phone'
export type AppointmentStatus = 'confirmed' | 'cancelled' | 'completed'
export type AppointmentReason = 'Gestion des comptes' | 'Projet immobilier' | 'Épargne & placements' | 'Assurances' | 'Crédit conso & auto' | 'Autre démarche'
export type AdvisorInitialView = 'overview' | 'booking' | 'messages' | 'contact' | 'appointments'
export type AppointmentView = 'upcoming' | 'history'

export interface Advisor {
  id: string
  name: string
  role: string
  specialty: string
  agencyName: string
  agencyAddress: string
  languages: string[]
  email: string
  phone: string
  agencyPhone: string
  availability: string
}

export interface Appointment {
  id: string
  reference: string
  reason: AppointmentReason
  format: AppointmentFormat
  date: string
  time: string
  durationMinutes: number
  status: AppointmentStatus
  notes: string
  advisorId: string
  createdAt: string
}

export interface TimeSlot {
  time: string
  available: boolean
}

export interface CreateAppointmentInput {
  reason: AppointmentReason
  format: AppointmentFormat
  date: string
  time: string
  durationMinutes: number
  notes: string
}

export type UpdateAppointmentInput = CreateAppointmentInput

export interface AttachmentMetadata {
  name: string
  type: string
  size: number
}

export interface AdvisorMessage {
  id: string
  author: 'client' | 'advisor'
  text: string
  sentAt: string
  attachment?: AttachmentMetadata
}

export type ConversationStatus = 'awaiting' | 'replied' | 'closed'

export interface Conversation {
  id: string
  reference: string
  subject: string
  category: string
  status: ConversationStatus
  unread: boolean
  createdAt: string
  updatedAt: string
  messages: AdvisorMessage[]
}

export interface SendMessageInput {
  category: string
  subject: string
  text: string
  attachment?: AttachmentMetadata
}

export interface AdvisorService {
  getAdvisor(): Promise<Advisor>
  getAppointments(): Promise<Appointment[]>
  getAvailableSlots(date: string, format: AppointmentFormat, excludeAppointmentId?: string): Promise<TimeSlot[]>
  getAvailableDates(year: number, month: number, format: AppointmentFormat, excludeAppointmentId?: string): Promise<string[]>
  createAppointment(input: CreateAppointmentInput, requestId?: string): Promise<Appointment>
  updateAppointment(id: string, input: UpdateAppointmentInput): Promise<Appointment>
  cancelAppointment(id: string): Promise<Appointment>
  getConversations(): Promise<Conversation[]>
  markConversationRead(id: string): Promise<void>
  sendMessage(input: SendMessageInput): Promise<Conversation>
  replyToConversation(conversationId: string, text: string): Promise<AdvisorMessage>
}

export interface AdvisorManagementProps {
  initialView?: AdvisorInitialView
  service?: AdvisorService
}

export interface AdvisorUICommand {
  type: 'advisor-management'
  props?: { initialView?: AdvisorInitialView }
}
