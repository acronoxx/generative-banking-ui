import type { AppointmentFormat, AppointmentReason, CreateAppointmentInput } from '../types.ts'
import { getParisDateKey, isBookableDate, slotsForDate } from './calendarUtils.ts'

export const appointmentReasons: AppointmentReason[] = ['Gestion des comptes', 'Projet immobilier', 'Épargne & placements', 'Assurances', 'Crédit conso & auto', 'Autre démarche']
export const appointmentFormats: AppointmentFormat[] = ['agency', 'video', 'phone']

export function validateAppointmentDraft(input: Partial<Omit<CreateAppointmentInput, 'reason' | 'format'>> & { reason?: AppointmentReason | ''; format?: AppointmentFormat | '' }, availableSlots: string[], today = getParisDateKey()): string[] {
  const errors: string[] = []
  if (!input.reason || !appointmentReasons.includes(input.reason)) errors.push('Choisissez le motif de votre rendez-vous.')
  if (!input.format || !appointmentFormats.includes(input.format)) errors.push('Choisissez un format de rendez-vous.')
  if (!input.date || !isBookableDate(input.date, today)) errors.push('Choisissez une date future disponible.')
  if (!input.time || !availableSlots.includes(input.time)) errors.push('Choisissez un créneau horaire disponible.')
  if (input.notes && input.notes.length > 500) errors.push('Les précisions ne peuvent pas dépasser 500 caractères.')
  return errors
}

export function isSlotGeneratedForDate(date: string, format: AppointmentFormat, time: string): boolean {
  return slotsForDate(date, format).includes(time)
}

export function validateContactMessage(category: string, subject: string, text: string): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!category) errors.category = 'Choisissez un objet pour votre demande.'
  if (!subject.trim()) errors.subject = 'Saisissez le sujet de votre message.'
  else if (subject.trim().length > 120) errors.subject = 'Le sujet ne peut pas dépasser 120 caractères.'
  if (!text.trim()) errors.text = 'Saisissez votre message.'
  else if (text.trim().length > 1500) errors.text = 'Le message ne peut pas dépasser 1 500 caractères.'
  return errors
}

export function validateAttachment(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png']
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png']
  if (!allowedExtensions.includes(extension) || !allowedTypes.includes(file.type)) return 'Formats autorisés : PDF, JPG ou PNG.'
  if (file.size > 5 * 1024 * 1024) return 'La pièce jointe ne peut pas dépasser 5 Mo.'
  return null
}
