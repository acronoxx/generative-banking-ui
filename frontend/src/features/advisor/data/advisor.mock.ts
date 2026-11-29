import type { Advisor, Appointment, Conversation } from '../types.ts'
import { addParisDays, getParisDateKey } from '../utils/calendarUtils.ts'

export const mockAdvisor: Advisor = {
  id: 'advisor-marc-dupont',
  name: 'Marc Dupont',
  role: 'Conseiller clientèle particuliers',
  specialty: 'Spécialiste en gestion de patrimoine',
  agencyName: 'Agence Brest Centre Liberté',
  agencyAddress: '14 rue du Siam, 29200 Brest',
  languages: ['Français', 'Anglais'],
  email: 'marc.dupont.conseiller@example.invalid',
  phone: '02 98 44 42 42',
  agencyPhone: '09 69 39 29 91',
  availability: 'Du mardi au vendredi, 09:00–18:00',
}

function futureWeekday(offset: number) {
  let date = addParisDays(getParisDateKey(), offset)
  while ([0, 1, 6].includes(new Date(`${date}T12:00:00+01:00`).getUTCDay())) date = addParisDays(date, 1)
  return date
}

const createdAt = () => new Date().toISOString()

export function createInitialAppointments(): Appointment[] {
  const today = getParisDateKey()
  const year = new Date().getFullYear()
  return [
    { id: 'appointment-upcoming-1', reference: `RDV-${year}-2081`, reason: 'Épargne & placements', format: 'agency', date: futureWeekday(8), time: '10:30', durationMinutes: 45, status: 'confirmed', notes: 'Faire le point sur les versements programmés.', advisorId: mockAdvisor.id, createdAt: createdAt() },
    { id: 'appointment-upcoming-2', reference: `RDV-${year}-2082`, reason: 'Projet immobilier', format: 'video', date: futureWeekday(19), time: '14:00', durationMinutes: 45, status: 'confirmed', notes: '', advisorId: mockAdvisor.id, createdAt: createdAt() },
    { id: 'appointment-history-1', reference: `RDV-${year}-1942`, reason: 'Gestion des comptes', format: 'agency', date: addParisDays(today, -24), time: '09:30', durationMinutes: 45, status: 'completed', notes: '', advisorId: mockAdvisor.id, createdAt: createdAt() },
    { id: 'appointment-history-2', reference: `RDV-${year}-1864`, reason: 'Assurances', format: 'phone', date: addParisDays(today, -42), time: '15:30', durationMinutes: 30, status: 'cancelled', notes: '', advisorId: mockAdvisor.id, createdAt: createdAt() },
  ]
}

const iso = (daysAgo: number, hour: number, minute: number) => {
  const date = new Date(Date.now() - daysAgo * 86_400_000)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

export function createInitialConversations(): Conversation[] {
  const year = new Date().getFullYear()
  return [
    {
      id: 'conversation-savings', reference: `MSG-${year}-0812`, subject: 'Optimisation Livret A & versements programmés', category: 'Épargne & placements', status: 'replied', unread: false, createdAt: iso(4, 9, 20), updatedAt: iso(1, 15, 42),
      messages: [
        { id: 'msg-savings-1', author: 'client', text: 'Bonjour Marc, suite à la vente de mes parts, je souhaiterais répartir 15 000 € sur des supports sans risque et réactiver des versements mensuels.', sentAt: iso(4, 9, 20) },
        { id: 'msg-savings-2', author: 'advisor', text: 'Bonjour Madame Laurent, c’est une excellente décision. Votre Livret A ayant encore de la capacité, nous pouvons étudier un placement sans risque et faire le point sur le LDDS à votre prochain rendez-vous.', sentAt: iso(3, 11, 4) },
        { id: 'msg-savings-3', author: 'client', text: 'Merci, je préparerai également mon échéancier de versements.', sentAt: iso(1, 15, 42) },
      ],
    },
    {
      id: 'conversation-loan', reference: `MSG-${year}-7910`, subject: 'Attestation de capacité d’emprunt résidence', category: 'Financement', status: 'awaiting', unread: true, createdAt: iso(2, 10, 15), updatedAt: iso(2, 10, 15),
      messages: [{ id: 'msg-loan-1', author: 'client', text: 'Bonjour, pourriez-vous m’indiquer les documents nécessaires pour établir une attestation de capacité d’emprunt ?', sentAt: iso(2, 10, 15) }],
    },
    {
      id: 'conversation-card', reference: `MSG-${year}-6441`, subject: 'Mise à jour des plafonds de ma carte', category: 'Cartes bancaires', status: 'closed', unread: false, createdAt: iso(18, 12, 0), updatedAt: iso(16, 16, 30),
      messages: [
        { id: 'msg-card-1', author: 'client', text: 'Bonjour, je souhaiterais ajuster temporairement le plafond de ma carte avant un déplacement.', sentAt: iso(18, 12, 0) },
        { id: 'msg-card-2', author: 'advisor', text: 'Bonjour, vous pouvez modifier vos plafonds depuis la rubrique Cartes. Nous pouvons aussi en parler ensemble si vous le souhaitez.', sentAt: iso(16, 16, 30) },
      ],
    },
  ]
}
