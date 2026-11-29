import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Icon } from '../../components/ui/Icon'
import { mockAdvisor } from './data/advisor.mock'
import { defaultAdvisorService } from './services/advisor.service'
import type { Advisor, AdvisorInitialView, AdvisorManagementProps, Appointment, AppointmentFormat, AppointmentReason, AppointmentStatus, Conversation, CreateAppointmentInput, TimeSlot } from './types'
import { createAppointmentIcs, formatDateLong, formatMonth, getParisDateKey, makeDateKey, parseDateKey } from './utils/calendarUtils'
import { appointmentFormats, appointmentReasons, validateAppointmentDraft, validateAttachment, validateContactMessage } from './utils/appointmentValidation'
import styles from './Advisor.module.css'

type View = AdvisorInitialView | 'contact-confirmation' | 'appointment-confirmation' | 'appointment-details' | 'reschedule'
type BookingDraft = { reason: AppointmentReason | ''; format: AppointmentFormat | ''; date: string; time: string; notes: string; approved: boolean }
type MessageFilter = 'all' | 'unread' | 'sent'

const formatLabels: Record<AppointmentFormat, string> = { agency: 'En agence', video: 'Visioconférence', phone: 'Par téléphone' }
const statusLabels: Record<AppointmentStatus, string> = { confirmed: 'Enregistré', cancelled: 'Annulé', completed: 'Terminé' }
const initialDraft = (): BookingDraft => ({ reason: '', format: '', date: '', time: '', notes: '', approved: false })
const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `request-${Date.now()}-${Math.random().toString(36).slice(2)}`
const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
const timeText = (time: string) => time
const makeMonthDate = (dateKey: string) => { const parts = parseDateKey(dateKey) ?? parseDateKey(getParisDateKey())!; return new Date(parts.year, parts.month - 1, 1, 12) }
const getMonthDates = (month: Date) => ({ year: month.getFullYear(), month: month.getMonth() })

export function AdvisorManagement(props: AdvisorManagementProps) {
  if (!import.meta.env.DEV) return null
  return <AdvisorManagementContent {...props} />
}

function AdvisorManagementContent({ initialView = 'overview', service = defaultAdvisorService }: AdvisorManagementProps) {
  const [view, setView] = useState<View>(initialView)
  const [advisor, setAdvisor] = useState<Advisor>(mockAdvisor)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null)
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const [appointmentTab, setAppointmentTab] = useState<'upcoming' | 'history'>('upcoming')
  const [messageFilter, setMessageFilter] = useState<MessageFilter>('all')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const [contactSent, setContactSent] = useState<Conversation | null>(null)
  const [bookingDraft, setBookingDraft] = useState<BookingDraft>(initialDraft)
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3 | 4>(1)
  const [bookingRequestId, setBookingRequestId] = useState(newRequestId)
  const [createdAppointmentId, setCreatedAppointmentId] = useState<string | null>(null)
  const [calendarMonth, setCalendarMonth] = useState(() => makeMonthDate(getParisDateKey()))
  const [availableDates, setAvailableDates] = useState<string[]>([])
  const [slots, setSlots] = useState<TimeSlot[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [appointmentErrors, setAppointmentErrors] = useState<string[]>([])
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null)
  const [contactCategory, setContactCategory] = useState('')
  const [contactSubject, setContactSubject] = useState('')
  const [contactText, setContactText] = useState('')
  const [contactFile, setContactFile] = useState<File | null>(null)
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({})
  const [replyText, setReplyText] = useState('')
  const [rescheduleDraft, setRescheduleDraft] = useState<BookingDraft>(initialDraft)
  const [rescheduleRequestError, setRescheduleRequestError] = useState('')
  const requestLock = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const selectedAppointment = appointments.find((item) => item.id === selectedAppointmentId) ?? null
  const activeConversation = conversations.find((item) => item.id === selectedConversationId) ?? null
  const createdAppointment = appointments.find((item) => item.id === createdAppointmentId) ?? null
  const upcomingAppointments = useMemo(() => appointments.filter((item) => item.status === 'confirmed' && item.date >= getParisDateKey()), [appointments])
  const historyAppointments = useMemo(() => appointments.filter((item) => item.status !== 'confirmed' || item.date < getParisDateKey()), [appointments])
  const visibleAppointments = appointmentTab === 'upcoming' ? upcomingAppointments : historyAppointments
  const visibleConversations = useMemo(() => conversations.filter((item) => messageFilter === 'all' || (messageFilter === 'unread' ? item.unread : item.messages.some((message) => message.author === 'client'))), [conversations, messageFilter])

  async function refreshAppointments() { setAppointments(await service.getAppointments()) }
  async function refreshConversations() { setConversations(await service.getConversations()) }

  useEffect(() => {
    let active = true
    Promise.all([service.getAdvisor(), service.getAppointments(), service.getConversations()]).then(([nextAdvisor, nextAppointments, nextConversations]) => {
      if (!active) return
      setAdvisor(nextAdvisor); setAppointments(nextAppointments); setConversations(nextConversations)
      setSelectedConversationId((current) => current ?? nextConversations[0]?.id ?? null)
    }).catch((error: unknown) => { if (active) setPageError(error instanceof Error ? error.message : 'Les informations sont momentanément indisponibles.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [service])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 5500)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    const active = view === 'booking' || view === 'reschedule'
    const format = view === 'reschedule' ? rescheduleDraft.format : bookingDraft.format
    let current = true
    if (!active || !format) {
      queueMicrotask(() => { if (current) setAvailableDates([]) })
      return () => { current = false }
    }
    const { year, month } = getMonthDates(calendarMonth)
    const excludeId = view === 'reschedule' ? selectedAppointmentId ?? undefined : undefined
    service.getAvailableDates(year, month, format, excludeId).then((dates) => {
      if (!current) return
      setAvailableDates(dates)
      const today = parseDateKey(getParisDateKey())!
      if (!dates.length && year === today.year && month === today.month - 1) setCalendarMonth(new Date(year, month + 1, 1, 12))
    }).catch((error: unknown) => { if (current) setPageError(error instanceof Error ? error.message : 'Les disponibilités sont momentanément indisponibles.') })
    return () => { current = false }
  }, [calendarMonth, bookingDraft.format, rescheduleDraft.format, selectedAppointmentId, service, view])

  const slotDate = view === 'reschedule' ? rescheduleDraft.date : bookingDraft.date
  const slotFormat = view === 'reschedule' ? rescheduleDraft.format : bookingDraft.format
  useEffect(() => {
    const active = view === 'booking' || view === 'reschedule'
    let current = true
    if (!active || !slotFormat || !slotDate) {
      queueMicrotask(() => { if (current) { setSlots([]); setSlotsLoading(false) } })
      return () => { current = false }
    }
    queueMicrotask(() => { if (current) setSlotsLoading(true) })
    service.getAvailableSlots(slotDate, slotFormat, view === 'reschedule' ? selectedAppointmentId ?? undefined : undefined).then((nextSlots) => {
      if (!current) return
      setSlots(nextSlots)
      const selectedTime = view === 'reschedule' ? rescheduleDraft.time : bookingDraft.time
      const available = nextSlots.some((slot) => slot.time === selectedTime)
      if (selectedTime && !available) {
        if (view === 'reschedule') setRescheduleDraft((value) => ({ ...value, time: '' }))
        else setBookingDraft((value) => ({ ...value, time: '' }))
      }
    }).catch((error: unknown) => { if (current) setPageError(error instanceof Error ? error.message : 'Les créneaux sont momentanément indisponibles.') }).finally(() => { if (current) setSlotsLoading(false) })
    return () => { current = false }
  }, [slotDate, slotFormat, bookingDraft.time, rescheduleDraft.time, selectedAppointmentId, service, view])

  function openBooking(format: AppointmentFormat | '' = '') {
    setBookingDraft({ ...initialDraft(), format })
    setBookingStep(1); setBookingRequestId(newRequestId()); setAppointmentErrors([]); setPageError('')
    setCalendarMonth(makeMonthDate(getParisDateKey())); setView('booking')
  }

  function updateBooking(update: Partial<BookingDraft>) { setBookingDraft((draft) => ({ ...draft, ...update })) }
  function updateReschedule(update: Partial<BookingDraft>) { setRescheduleDraft((draft) => ({ ...draft, ...update })) }

  function advanceBooking() {
    if (bookingStep === 1) {
      const missing = validateAppointmentDraft({ ...bookingDraft, date: getParisDateKey(), time: '09:00' }, ['09:00'])
      const errors = missing.filter((item) => item.includes('motif') || item.includes('format'))
      setAppointmentErrors(errors)
      if (!errors.length) setBookingStep(2)
      return
    }
    if (bookingStep === 2) {
      const errors = validateAppointmentDraft(bookingDraft, slots.filter((slot) => slot.available).map((slot) => slot.time))
      setAppointmentErrors(errors)
      if (!errors.length) setBookingStep(3)
    }
  }

  async function confirmBooking() {
    if (!bookingDraft.reason || !bookingDraft.format || !bookingDraft.date || !bookingDraft.time || !bookingDraft.approved || requestLock.current) {
      setAppointmentErrors(['Vérifiez les informations et confirmez leur partage pour continuer.'])
      return
    }
    requestLock.current = true; setBusy(true); setPageError(''); setAppointmentErrors([])
    try {
      const input: CreateAppointmentInput = { reason: bookingDraft.reason, format: bookingDraft.format, date: bookingDraft.date, time: bookingDraft.time, durationMinutes: 45, notes: bookingDraft.notes.trim() }
      const created = await service.createAppointment(input, bookingRequestId)
      await refreshAppointments(); setCreatedAppointmentId(created.id); setSelectedAppointmentId(created.id); setBookingStep(4); setView('appointment-confirmation')
      setNotice('Votre demande de rendez-vous a été enregistrée dans cet aperçu. Elle n’a pas été transmise au conseiller.')
    } catch (error) { setPageError(error instanceof Error ? error.message : 'Le rendez-vous n’a pas pu être enregistré.') }
    finally { requestLock.current = false; setBusy(false) }
  }

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = validateContactMessage(contactCategory, contactSubject, contactText)
    if (contactFile) {
      const fileError = validateAttachment(contactFile)
      if (fileError) errors.file = fileError
    }
    setContactErrors(errors)
    if (Object.keys(errors).length || requestLock.current) return
    requestLock.current = true; setBusy(true); setPageError('')
    try {
      const conversation = await service.sendMessage({ category: contactCategory, subject: contactSubject, text: contactText, ...(contactFile ? { attachment: { name: contactFile.name, type: contactFile.type, size: contactFile.size } } : {}) })
      await refreshConversations(); setContactSent(conversation); setSelectedConversationId(conversation.id); setView('contact-confirmation')
      setNotice('Votre message a été enregistré dans cet aperçu. Il n’a pas été transmis au conseiller.')
    } catch (error) { setPageError(error instanceof Error ? error.message : 'Le message n’a pas pu être enregistré.') }
    finally { requestLock.current = false; setBusy(false) }
  }

  async function selectConversation(conversation: Conversation) {
    setSelectedConversationId(conversation.id); setReplyText('')
    if (conversation.unread) {
      try { await service.markConversationRead(conversation.id); await refreshConversations() }
      catch (error) { setPageError(error instanceof Error ? error.message : 'La conversation n’a pas pu être mise à jour.') }
    }
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeConversation || !replyText.trim() || requestLock.current) return
    requestLock.current = true; setBusy(true); setPageError('')
    try { await service.replyToConversation(activeConversation.id, replyText); setReplyText(''); await refreshConversations() }
    catch (error) { setPageError(error instanceof Error ? error.message : 'La réponse n’a pas pu être enregistrée.') }
    finally { requestLock.current = false; setBusy(false) }
  }

  function openAppointment(appointment: Appointment) { setSelectedAppointmentId(appointment.id); setRescheduleRequestError(''); setView('appointment-details') }

  function beginReschedule(appointment: Appointment) {
    setSelectedAppointmentId(appointment.id)
    setBookingStep(1)
    setRescheduleDraft({ reason: appointment.reason, format: appointment.format, date: appointment.date, time: appointment.time, notes: appointment.notes, approved: true })
    setCalendarMonth(makeMonthDate(appointment.date)); setRescheduleRequestError(''); setView('reschedule')
  }

  async function confirmReschedule() {
    if (!selectedAppointmentId || !rescheduleDraft.reason || !rescheduleDraft.format) return
    const errors = validateAppointmentDraft(rescheduleDraft, slots.filter((slot) => slot.available).map((slot) => slot.time))
    if (errors.length) { setRescheduleRequestError(errors[0]); return }
    if (requestLock.current) return
    requestLock.current = true; setBusy(true); setPageError(''); setRescheduleRequestError('')
    try {
      await service.updateAppointment(selectedAppointmentId, { reason: rescheduleDraft.reason, format: rescheduleDraft.format, date: rescheduleDraft.date, time: rescheduleDraft.time, durationMinutes: 45, notes: rescheduleDraft.notes.trim() })
      await refreshAppointments(); setView('appointment-details'); setNotice('Les modifications ont été enregistrées dans cet aperçu. Elles n’ont pas été transmises.')
    } catch (error) { setRescheduleRequestError(error instanceof Error ? error.message : 'Les modifications n’ont pas pu être enregistrées.') }
    finally { requestLock.current = false; setBusy(false) }
  }

  async function confirmCancellation() {
    if (!cancelTarget || requestLock.current) return
    requestLock.current = true; setBusy(true); setPageError('')
    try {
      const cancelled = await service.cancelAppointment(cancelTarget.id)
      setAppointments((items) => items.map((item) => item.id === cancelled.id ? cancelled : item)); setCancelTarget(null); setSelectedAppointmentId(cancelled.id)
      setNotice('La demande d’annulation a été enregistrée dans cet aperçu. Elle n’a pas été transmise.')
    } catch (error) { setPageError(error instanceof Error ? error.message : 'Le rendez-vous n’a pas pu être annulé.'); setCancelTarget(null) }
    finally { requestLock.current = false; setBusy(false) }
  }

  function downloadCalendarFile(appointment: Appointment) {
    const ics = createAppointmentIcs({ reference: appointment.reference, reason: appointment.reason, date: appointment.date, time: appointment.time, durationMinutes: appointment.durationMinutes, format: formatLabels[appointment.format], advisor: advisor.name })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${appointment.reference}.ics`; anchor.click(); URL.revokeObjectURL(url)
  }

  function resetContact() {
    setContactCategory(''); setContactSubject(''); setContactText(''); setContactFile(null); setContactErrors({}); setPageError('')
    if (fileInput.current) fileInput.current.value = ''
  }

  if (loading) return <main className={styles.module}><div className={styles.loading}>Chargement de votre espace conseiller…</div></main>

  return <main className={styles.module}>
    <div className={styles.page}>
      <Breadcrumb view={view} appointment={selectedAppointment} onBack={() => setView('overview')} />
      <p className={styles.localNotice}>Les informations affichées sont des exemples. Vos demandes ne sont pas transmises à votre conseiller.</p>
      {pageError && <div className={styles.errorBanner} role="alert"><span>{pageError}</span><button type="button" aria-label="Fermer le message" onClick={() => setPageError('')}>×</button></div>}
      {notice && <div className={styles.toast} role="status"><span>✓</span><span>{notice}</span><button type="button" aria-label="Fermer la notification" onClick={() => setNotice('')}>×</button></div>}

      {view === 'overview' && <AdvisorDashboard advisor={advisor} appointments={upcomingAppointments} onBook={openBooking} onContact={() => { resetContact(); setView('contact') }} onMessages={() => setView('messages')} onAppointments={() => { setAppointmentTab('upcoming'); setView('appointments') }} onOpenAppointment={openAppointment} onReschedule={beginReschedule} onCancel={setCancelTarget} />}
      {view === 'contact' && <ContactForm advisor={advisor} category={contactCategory} subject={contactSubject} text={contactText} file={contactFile} errors={contactErrors} busy={busy} inputRef={fileInput} onCategory={(value) => { setContactCategory(value); setContactErrors((current) => ({ ...current, category: '' })) }} onSubject={(value) => setContactSubject(value)} onText={setContactText} onFile={(file) => { setContactFile(file); setContactErrors((current) => ({ ...current, file: '' })) }} onSubmit={submitContact} onCancel={() => { resetContact(); setView('overview') }} />}
      {view === 'contact-confirmation' && contactSent && <ContactConfirmation conversation={contactSent} onMessages={() => setView('messages')} onHome={() => setView('overview')} />}
      {view === 'messages' && <MessagesView advisor={advisor} conversations={visibleConversations} selected={activeConversation} filter={messageFilter} reply={replyText} busy={busy} onFilter={setMessageFilter} onSelect={selectConversation} onReply={setReplyText} onSend={sendReply} onContact={() => { resetContact(); setView('contact') }} />}
      {(view === 'booking' || view === 'reschedule') && <BookingFlow
        advisor={advisor} view={view} step={bookingStep} draft={view === 'reschedule' ? rescheduleDraft : bookingDraft} month={calendarMonth} availableDates={availableDates} slots={slots} slotsLoading={slotsLoading} errors={appointmentErrors} formError={view === 'reschedule' ? rescheduleRequestError : ''} busy={busy} previousAppointment={view === 'reschedule' ? selectedAppointment : null}
        onMonth={setCalendarMonth} onDraft={view === 'reschedule' ? updateReschedule : updateBooking} onStep={setBookingStep} onErrors={setAppointmentErrors} onContinue={advanceBooking} onConfirm={view === 'reschedule' ? confirmReschedule : confirmBooking} onCancel={() => { setAppointmentErrors([]); setPageError(''); setView(view === 'reschedule' ? 'appointment-details' : 'overview') }} onBack={() => { setAppointmentErrors([]); setBookingStep((step) => Math.max(1, step - 1) as 1 | 2 | 3 | 4) }} />}
      {view === 'appointment-confirmation' && createdAppointment && <AppointmentConfirmation appointment={createdAppointment} advisor={advisor} onView={() => openAppointment(createdAppointment)} onHome={() => setView('overview')} onCalendar={() => downloadCalendarFile(createdAppointment)} />}
      {view === 'appointments' && <AppointmentsView appointments={visibleAppointments} activeTab={appointmentTab} onTab={setAppointmentTab} onOpen={openAppointment} onReschedule={beginReschedule} onCancel={setCancelTarget} onBook={() => openBooking()} />}
      {view === 'appointment-details' && selectedAppointment && <AppointmentDetails appointment={selectedAppointment} advisor={advisor} onBack={() => { setAppointmentTab(selectedAppointment.status === 'confirmed' ? 'upcoming' : 'history'); setView('appointments') }} onReschedule={() => beginReschedule(selectedAppointment)} onCancel={() => setCancelTarget(selectedAppointment)} onCalendar={() => downloadCalendarFile(selectedAppointment)} />}
      {view === 'reschedule' && null}
      {view === 'appointment-details' && !selectedAppointment && <EmptyPanel title="Rendez-vous introuvable" action="Retour à mon conseiller" onAction={() => setView('overview')} />}
      {view === 'appointment-confirmation' && !createdAppointment && <EmptyPanel title="Rendez-vous indisponible" action="Retour à mon conseiller" onAction={() => setView('overview')} />}
    </div>
    {cancelTarget && <CancelAppointmentDialog appointment={cancelTarget} advisor={advisor} busy={busy} onCancel={() => setCancelTarget(null)} onConfirm={() => { void confirmCancellation() }} />}
  </main>
}

function Breadcrumb({ view, appointment, onBack }: { view: View; appointment: Appointment | null; onBack: () => void }) {
  const labels: Record<View, string> = { overview: 'Mon conseiller bancaire', contact: 'Contacter mon conseiller', 'contact-confirmation': 'Message enregistré', messages: 'Historique des échanges', booking: 'Prendre rendez-vous', 'appointment-confirmation': 'Rendez-vous enregistré', appointments: 'Mes rendez-vous', 'appointment-details': 'Détails du rendez-vous', reschedule: 'Modifier le rendez-vous' }
  return <nav className={styles.breadcrumb} aria-label="Fil d’Ariane"><span>Espace Sécurisé</span><i>›</i><span>Mon Conseiller Bancaire</span><i>›</i><strong>{appointment && (view === 'appointment-details' || view === 'reschedule') ? `${labels[view]} · ${appointment.reference}` : labels[view]}</strong>{view !== 'overview' && <button type="button" onClick={onBack}>← Retour au conseiller</button>}</nav>
}

function AdvisorDashboard({ advisor, appointments, onBook, onContact, onMessages, onAppointments, onOpenAppointment, onReschedule, onCancel }: { advisor: Advisor; appointments: Appointment[]; onBook: (format?: AppointmentFormat | '') => void; onContact: () => void; onMessages: () => void; onAppointments: () => void; onOpenAppointment: (appointment: Appointment) => void; onReschedule: (appointment: Appointment) => void; onCancel: (appointment: Appointment) => void }) {
  return <>
    <header className={styles.dashboardHeader}><div><p className={styles.eyebrow}>VOTRE CONSEILLER</p><h1>Mon conseiller bancaire</h1><p>Échangez avec votre conseiller et organisez un rendez-vous selon vos disponibilités.</p></div><span className={styles.advisorPill}>Conseiller référent</span></header>
    <div className={styles.dashboardGrid}>
      <section className={styles.profileCard} aria-labelledby="advisor-name"><div className={styles.profileTop}><Avatar name={advisor.name} large /><div className={styles.profileIdentity}><span className={styles.eyebrow}>CONSEILLER CLIENTÈLE PARTICULIERS</span><h2 id="advisor-name">{advisor.name}</h2><p>{advisor.specialty}</p><div className={styles.inlineMeta}><span>⌖ {advisor.agencyName}</span><span>◉ {advisor.languages.join(', ')}</span></div></div></div>
        <div className={styles.contactDetails}><div><Icon name="mail" size={17} /><span><b>Messagerie</b><small>Échangez dans votre espace</small></span></div><div><Icon name="phone" size={17} /><span><b>{advisor.agencyPhone}</b><small>Accueil de l’agence · {advisor.availability}</small></span></div></div>
        <div className={styles.primaryActions}><button type="button" className={styles.primaryButton} onClick={() => onBook()}><Icon name="calendar" size={16} /> Prendre rendez-vous</button><button type="button" className={styles.orangeButton} onClick={onContact}><Icon name="mail" size={16} /> Écrire un message</button><button type="button" className={styles.outlineButton} onClick={onMessages}>Voir l’historique</button></div>
      </section>
      <AgencyCard advisor={advisor} />
    </div>

    <section className={styles.contactChannels} aria-labelledby="contact-channels-title"><div className={styles.sectionTitle}><div><h2 id="contact-channels-title">Canaux de contact prioritaires</h2><p>Choisissez le moyen d’échange qui vous convient.</p></div></div><div className={styles.channelGrid}>
      <Channel icon="mail" title="Messagerie" text="Rédigez un message et retrouvez-le dans votre historique." action="Écrire un message" tone="purple" onClick={onContact} />
      <Channel icon="calendar" title="Rendez-vous en agence" text="Rencontrez votre conseiller à l’agence Brest Centre Liberté." action="Choisir un créneau" tone="teal" onClick={() => onBook('agency')} />
      <Channel icon="phone" title="Rendez-vous à distance" text="Échangez par visioconférence ou par téléphone selon votre préférence." action="Rendez-vous à distance" tone="orange" onClick={() => onBook('video')} />
    </div></section>

    <section className={styles.appointmentSection} aria-labelledby="upcoming-title"><div className={styles.sectionTitle}><div><h2 id="upcoming-title">Mes prochains rendez-vous <span className={styles.countPill}>{appointments.length}</span></h2><p>Retrouvez et gérez vos rendez-vous à venir.</p></div><button type="button" className={styles.textButton} onClick={onAppointments}>Tous mes rendez-vous <span aria-hidden="true">→</span></button></div>
      {appointments.length ? <div className={styles.appointmentList}>{appointments.slice(0, 3).map((item) => <AppointmentRow key={item.id} appointment={item} onOpen={() => onOpenAppointment(item)} onReschedule={() => onReschedule(item)} onCancel={() => onCancel(item)} />)}</div> : <EmptyPanel title="Aucun rendez-vous à venir" action="Prendre rendez-vous" onAction={() => onBook()} />}
    </section>
  </>
}

function AgencyCard({ advisor }: { advisor: Advisor }) {
  return <aside className={styles.agencyCard} aria-label="Informations de l’agence"><div className={styles.agencyHeading}><div><span className={styles.eyebrow}>VOTRE AGENCE</span><h2>{advisor.agencyName}</h2></div></div><p>{advisor.agencyAddress}</p><dl className={styles.hours}><div><dt>Du mardi au vendredi</dt><dd>09:00 – 18:00</dd></div><div><dt>Le samedi</dt><dd>09:00 – 13:00</dd></div><div><dt>Lundi & dimanche</dt><dd>Fermé</dd></div></dl><span className={styles.phoneLink}><Icon name="phone" size={15} /> {advisor.agencyPhone}</span></aside>
}

function Avatar({ name, large = false }: { name: string; large?: boolean }) { return <span className={`${styles.avatar} ${large ? styles.avatarLarge : ''}`} aria-hidden="true">{initials(name)}</span> }

function Channel({ icon, title, text, action, tone, onClick }: { icon: 'mail' | 'calendar' | 'phone'; title: string; text: string; action: string; tone: 'purple' | 'teal' | 'orange'; onClick: () => void }) {
  return <article className={styles.channelCard}><span className={`${styles.channelIcon} ${styles[`tone_${tone}`]}`}><Icon name={icon} size={19} /></span><h3>{title}</h3><p>{text}</p><button type="button" onClick={onClick}>{action} <span aria-hidden="true">→</span></button></article>
}

function AppointmentRow({ appointment, onOpen, onReschedule, onCancel }: { appointment: Appointment; onOpen: () => void; onReschedule: () => void; onCancel: () => void }) {
  return <article className={styles.appointmentRow}><span className={styles.appointmentIcon}><Icon name="calendar" size={18} /></span><div className={styles.appointmentSummary}><h3>{appointment.reason}</h3><p><span>{formatDateLong(appointment.date)}</span><span>{appointment.time} · {appointment.durationMinutes} min</span><span>{formatLabels[appointment.format]}</span></p></div><StatusBadge status={appointment.status} /><div className={styles.rowActions}><button type="button" className={styles.outlineButton} onClick={onOpen}>Détails</button>{appointment.status === 'confirmed' && <><button type="button" className={styles.outlineButton} onClick={onReschedule}>Modifier</button><button type="button" className={styles.iconButton} aria-label="Annuler le rendez-vous" onClick={onCancel}>×</button></>}</div></article>
}

function StatusBadge({ status }: { status: AppointmentStatus }) { return <span className={`${styles.status} ${styles[`status_${status}`]}`}><i />{statusLabels[status]}</span> }

function ContactForm({ advisor, category, subject, text, file, errors, busy, inputRef, onCategory, onSubject, onText, onFile, onSubmit, onCancel }: { advisor: Advisor; category: string; subject: string; text: string; file: File | null; errors: Record<string, string>; busy: boolean; inputRef: React.RefObject<HTMLInputElement | null>; onCategory: (value: string) => void; onSubject: (value: string) => void; onText: (value: string) => void; onFile: (file: File | null) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  function fileChanged(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null
    if (selected) { const error = validateAttachment(selected); if (error) { onFile(selected); return } }
    onFile(selected)
  }
  return <section className={styles.flowSection} aria-labelledby="contact-title"><div className={styles.flowHeading}><div><p className={styles.eyebrow}>MESSAGERIE CONSEILLER</p><h1 id="contact-title">Contacter mon conseiller</h1><p>Rédigez votre demande à {advisor.name}.</p></div><div className={styles.advisorMini}><Avatar name={advisor.name} /><span><b>{advisor.name}</b><small>{advisor.agencyName}</small></span></div></div>
    <form className={styles.formCard} onSubmit={onSubmit} noValidate><div className={styles.fieldGrid}><label className={styles.field}><span>Objet de la demande <b>*</b></span><select value={category} onChange={(event) => onCategory(event.target.value)}><option value="">Sélectionnez une catégorie…</option>{['Comptes bancaires', 'Virements', 'Cartes bancaires', 'Assurances', 'Financement', 'Autre demande'].map((item) => <option key={item}>{item}</option>)}</select>{errors.category && <small role="alert" className={styles.fieldError}>{errors.category}</small>}</label>
      <label className={styles.field}><span>Sujet de votre message <b>*</b></span><input value={subject} maxLength={120} onChange={(event) => onSubject(event.target.value)} placeholder="Ex. Question sur mon épargne" />{errors.subject && <small role="alert" className={styles.fieldError}>{errors.subject}</small>}</label>
      <label className={`${styles.field} ${styles.fullField}`}><span>Votre message <b>*</b><small>{text.length} / 1 500 caractères</small></span><textarea value={text} maxLength={1500} rows={7} onChange={(event) => onText(event.target.value)} placeholder={`Bonjour ${advisor.name.split(' ')[0]},\n\nJe souhaiterais obtenir des informations concernant…`} />{errors.text && <small role="alert" className={styles.fieldError}>{errors.text}</small>}</label>
      <div className={`${styles.field} ${styles.fullField}`}><span>Pièce jointe <small>(facultatif · 5 Mo maximum)</small></span><input ref={inputRef} className={styles.fileInput} id="advisor-attachment" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={fileChanged} /><label htmlFor="advisor-attachment" className={styles.dropzone}><Icon name="paperclip" size={22} /><b>{file ? file.name : 'Glissez un document ou cliquez pour parcourir'}</b><small>Formats acceptés : PDF, JPG, PNG. Le fichier reste sur cet appareil.</small></label>{errors.file && <small role="alert" className={styles.fieldError}>{errors.file}</small>}{file && <button type="button" className={styles.removeFile} onClick={() => { onFile(null); if (inputRef.current) inputRef.current.value = '' }}>Retirer la pièce jointe</button>}</div></div>
      <div className={styles.formActions}><button type="button" className={styles.textButton} onClick={onCancel}>Annuler</button><button type="submit" className={styles.primaryButton} disabled={busy}>{busy ? 'Enregistrement…' : <><Icon name="mail" size={15} /> Enregistrer le message</>}</button></div><p className={styles.localNote}>Le message sera conservé dans cet aperçu et ne sera pas transmis à votre conseiller.</p>
    </form>
  </section>
}

function ContactConfirmation({ conversation, onMessages, onHome }: { conversation: Conversation; onMessages: () => void; onHome: () => void }) {
  return <section className={`${styles.formCard} ${styles.confirmationCard}`} aria-labelledby="message-confirmed"><span className={`${styles.confirmationIcon} ${styles.tone_teal}`}>✓</span><p className={styles.eyebrow}>MESSAGE ENREGISTRÉ</p><h1 id="message-confirmed">Votre message est enregistré</h1><p>Il est disponible dans votre historique. Il n’a pas été transmis à votre conseiller.</p><dl className={styles.confirmationSummary}><div><dt>Référence</dt><dd>{conversation.reference}</dd></div><div><dt>Objet</dt><dd>{conversation.subject}</dd></div><div><dt>Catégorie</dt><dd>{conversation.category}</dd></div></dl><div className={styles.formActions}><button type="button" className={styles.outlineButton} onClick={onHome}>Retour au conseiller</button><button type="button" className={styles.primaryButton} onClick={onMessages}>Voir mon historique</button></div></section>
}

function MessagesView({ advisor, conversations, selected, filter, reply, busy, onFilter, onSelect, onReply, onSend, onContact }: { advisor: Advisor; conversations: Conversation[]; selected: Conversation | null; filter: MessageFilter; reply: string; busy: boolean; onFilter: (filter: MessageFilter) => void; onSelect: (conversation: Conversation) => void; onReply: (text: string) => void; onSend: (event: FormEvent<HTMLFormElement>) => void; onContact: () => void }) {
  return <section className={styles.messagesSection} aria-labelledby="messages-title"><div className={styles.sectionTitle}><div><p className={styles.eyebrow}>MESSAGERIE</p><h1 id="messages-title">Mes échanges avec mon conseiller</h1><p>Retrouvez vos messages et les réponses reçues.</p></div><button type="button" className={styles.primaryButton} onClick={onContact}><Icon name="plus" size={15} /> Nouveau message</button></div><div className={styles.messageFilters} role="group" aria-label="Filtrer les conversations">{([['all', 'Tous'], ['unread', 'Non lus'], ['sent', 'Envoyés par moi']] as const).map(([key, label]) => <button type="button" key={key} className={filter === key ? styles.filterActive : ''} onClick={() => onFilter(key)}>{label}{key === 'unread' && conversations.filter((item) => item.unread).length > 0 && <span>{conversations.filter((item) => item.unread).length}</span>}</button>)}</div>
    <div className={styles.messagesLayout}><div className={styles.conversationList} aria-label="Conversations">{conversations.length ? conversations.map((item) => <button type="button" key={item.id} className={`${styles.conversationItem} ${selected?.id === item.id ? styles.conversationSelected : ''}`} onClick={() => onSelect(item)}><span className={styles.conversationTop}><b>{item.subject}</b>{item.unread && <i aria-label="Non lu" />}</span><span className={styles.conversationPreview}>{item.messages.at(-1)?.text}</span><span className={styles.conversationMeta}><span>{item.reference}</span><span>{formatRelative(item.updatedAt)}</span></span><span className={`${styles.conversationStatus} ${styles[`conversation_${item.status}`]}`}>{item.status === 'replied' ? 'Réponse reçue' : item.status === 'closed' ? 'Clôturée' : 'En attente'}</span></button>) : <p className={styles.emptyText}>Aucune conversation dans ce filtre.</p>}</div>
      {selected ? <article className={styles.thread}><header className={styles.threadHeader}><div><h2 id="thread-title">{selected.subject}</h2><p>{selected.reference} · {selected.category}</p></div><span className={styles.threadAdvisor}><Avatar name={advisor.name} />{advisor.name}</span></header><div className={styles.threadBody} aria-labelledby="thread-title">{selected.messages.map((message) => <div key={message.id} className={`${styles.bubbleRow} ${message.author === 'client' ? styles.bubbleClient : ''}`}><div className={styles.bubbleMeta}>{message.author === 'client' ? 'Claire Laurent (vous)' : `${advisor.name} · Conseiller`} · {formatRelative(message.sentAt)}</div><div className={`${styles.bubble} ${message.author === 'client' ? styles.bubbleOwn : ''}`}>{message.text}{message.attachment && <div className={styles.attachmentChip}><Icon name="file" size={15} />{message.attachment.name}<small>{formatBytes(message.attachment.size)}</small></div>}</div></div>)}</div><form className={styles.replyForm} onSubmit={onSend}><label className={styles.srOnly} htmlFor="advisor-reply">Répondre à cette conversation</label><textarea id="advisor-reply" rows={2} value={reply} onChange={(event) => onReply(event.target.value)} maxLength={1500} placeholder={`Répondre à ${advisor.name}…`} /><button type="submit" className={styles.primaryButton} disabled={!reply.trim() || busy} aria-label="Enregistrer la réponse"><Icon name="arrow-up" size={17} /></button><small>Votre réponse restera dans cet aperçu et ne sera pas transmise.</small></form></article> : <EmptyPanel title="Sélectionnez une conversation" action="Nouveau message" onAction={onContact} />}</div>
  </section>
}

function BookingFlow({ advisor, view, step, draft, month, availableDates, slots, slotsLoading, errors, formError, busy, previousAppointment, onMonth, onDraft, onStep, onErrors, onContinue, onConfirm, onCancel, onBack }: { advisor: Advisor; view: 'booking' | 'reschedule'; step: 1 | 2 | 3 | 4; draft: BookingDraft; month: Date; availableDates: string[]; slots: TimeSlot[]; slotsLoading: boolean; errors: string[]; formError: string; busy: boolean; previousAppointment: Appointment | null; onMonth: (month: Date) => void; onDraft: (update: Partial<BookingDraft>) => void; onStep: (step: 1 | 2 | 3 | 4) => void; onErrors: (errors: string[]) => void; onContinue: () => void; onConfirm: () => Promise<void>; onCancel: () => void; onBack: () => void }) {
  const [shared, setShared] = useState(draft.approved)
  const format = draft.format || 'agency'
  const draftInput = { reason: draft.reason, format: draft.format, date: draft.date, time: draft.time, durationMinutes: 45, notes: draft.notes }
  const readyErrors = validateAppointmentDraft(draftInput, slots.filter((slot) => slot.available).map((slot) => slot.time))
  const canReview = readyErrors.length === 0
  const monthYear = month.getFullYear(), monthIndex = month.getMonth()
  const monthDayCount = new Date(monthYear, monthIndex + 1, 0).getDate()
  const firstWeekdayOffset = (new Date(monthYear, monthIndex, 1, 12).getDay() + 6) % 7
  const minMonth = makeMonthDate(getParisDateKey())
  const previousMonth = new Date(monthYear, monthIndex - 1, 1, 12)
  const nextMonth = new Date(monthYear, monthIndex + 1, 1, 12)

  function selectDate(date: string) { onDraft({ date, time: '' }); onErrors([]) }
  function changeFormat(next: AppointmentFormat) { onDraft({ format: next, date: '', time: '' }); onErrors([]) }
  function stepNext() {
    if (step === 1) { onContinue(); return }
    if (step === 2) { onContinue(); return }
    if (step === 3 && canReview && shared) { onErrors([]); void onConfirm(); return }
  }

  return <section className={styles.flowSection} aria-labelledby="booking-title"><div className={styles.flowHeading}><div><p className={styles.eyebrow}>{view === 'reschedule' ? 'GESTION DES RENDEZ-VOUS' : 'ESPACE CONSEILLER'}</p><h1 id="booking-title">{view === 'reschedule' ? 'Modifier un rendez-vous' : 'Prendre rendez-vous'}</h1><p>{view === 'reschedule' ? 'Choisissez une nouvelle date et un nouveau créneau.' : `Planifiez votre entretien personnalisé avec ${advisor.name}.`}</p></div><span className={styles.advisorPill}><Avatar name={advisor.name} /> Conseiller : {advisor.name}</span></div>
    <Stepper step={step} reschedule={view === 'reschedule'} />
    {step === 1 && <div className={styles.wizardCard}><p className={styles.stepTitle}>1. Quel est l’objet de votre rendez-vous ?</p><div className={styles.reasonGrid}>{appointmentReasons.map((reason, index) => <button type="button" key={reason} className={`${styles.choiceCard} ${draft.reason === reason ? styles.choiceSelected : ''}`} onClick={() => { onDraft({ reason }); onErrors([]) }}><span className={styles.choiceIcon}>{['▣', '⌂', '⌁', '◇', '▤', '•••'][index]}</span><b>{reason}</b><small>{['Comptes, découvert, plafonds', 'Prêt, négociation, investissement', 'Assurance-vie, livrets, PEA', 'Auto, habitation, prévoyance', 'Véhicule vert, travaux, imprévus', 'Transmission, bilan global'][index]}</small></button>)}</div><p className={styles.fieldLabel}>Sous quel format préférez-vous échanger ?</p><div className={styles.formatGrid}>{appointmentFormats.map((value) => <button key={value} type="button" className={`${styles.formatCard} ${draft.format === value ? styles.choiceSelected : ''}`} onClick={() => changeFormat(value)}><span>{value === 'agency' ? '⌂' : value === 'video' ? '▣' : '☎'}</span><b>{formatLabels[value]}</b><small>{value === 'agency' ? advisor.agencyName : value === 'video' ? 'Lien de connexion communiqué après confirmation' : 'Le conseiller vous appelle'}</small></button>)}</div><label className={styles.field}><span>Précisions complémentaires <small>(facultatif)</small></span><textarea rows={2} maxLength={500} value={draft.notes} onChange={(event) => onDraft({ notes: event.target.value })} placeholder="Un sujet que vous souhaitez aborder" /></label>{errors.length > 0 && <ErrorList errors={errors} />}{view === 'reschedule' && previousAppointment && <p className={styles.subtleText}>Rendez-vous actuel : {formatDateLong(previousAppointment.date)} à {previousAppointment.time} · {formatLabels[previousAppointment.format]}</p>}<div className={styles.formActions}><button type="button" className={styles.textButton} onClick={onCancel}>{view === 'reschedule' ? 'Annuler' : 'Retour au conseiller'}</button><button type="button" className={styles.primaryButton} disabled={!draft.reason || !draft.format} onClick={stepNext}>Choisir la date <span aria-hidden="true">→</span></button></div></div>}
    {step === 2 && <div className={styles.wizardCard}><p className={styles.stepTitle}>2. Choisissez votre créneau</p><p className={styles.subtleText}>Les horaires sont affichés en heure de Paris · Durée estimée : 45 minutes.</p><div className={styles.calendarLayout}><div className={styles.calendarCard}><div className={styles.calendarHeading}><button type="button" className={styles.iconButton} aria-label="Mois précédent" disabled={previousMonth < minMonth} onClick={() => onMonth(previousMonth)}>‹</button><h2>{formatMonth(month)}</h2><button type="button" className={styles.iconButton} aria-label="Mois suivant" onClick={() => onMonth(nextMonth)}>›</button></div><div className={styles.calendarGrid} role="grid" aria-label={formatMonth(month)}>{['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((day) => <span key={day} className={styles.weekday}>{day}</span>)}{Array.from({ length: firstWeekdayOffset }, (_, index) => <span aria-hidden="true" key={`empty-${index}`} />)}{Array.from({ length: monthDayCount }, (_, index) => { const date = makeDateKey(monthYear, monthIndex, index + 1); const available = availableDates.includes(date); return <button type="button" role="gridcell" key={date} disabled={!available} aria-pressed={draft.date === date} aria-label={`${formatDateLong(date)}${available ? '' : ', indisponible'}`} className={`${styles.dayButton} ${draft.date === date ? styles.daySelected : ''} ${date === getParisDateKey() ? styles.dayToday : ''}`} onClick={() => selectDate(date)}>{index + 1}</button> })}</div><p className={styles.calendarLegend}><i /> Créneaux disponibles</p></div>
        <div className={styles.slotsPanel}><h3>Créneaux disponibles</h3>{draft.date && <p>{formatDateLong(draft.date)}</p>}{slotsLoading ? <p className={styles.emptyText}>Recherche des disponibilités…</p> : draft.date && slots.length ? <div className={styles.slotGrid}>{slots.map((slot) => <button type="button" key={slot.time} disabled={!slot.available} aria-pressed={draft.time === slot.time} className={draft.time === slot.time ? styles.slotSelected : ''} onClick={() => { onDraft({ time: slot.time }); onErrors([]) }}>{timeText(slot.time)}</button>)}</div> : <p className={styles.emptyText}>{draft.date ? 'Aucun créneau ne reste disponible ce jour. Choisissez une autre date.' : 'Sélectionnez une date pour afficher les créneaux disponibles.'}</p>}{draft.date && draft.time && <div className={styles.slotSummary}><Icon name="calendar" size={18} /><span><b>Sélection actuelle</b><small>{formatDateLong(draft.date)} à {draft.time} · 45 min · {formatLabels[format]}</small></span></div>}</div></div>
      {errors.length > 0 && <ErrorList errors={errors} />}{formError && <p className={styles.errorText} role="alert">{formError}</p>}<div className={styles.formActions}><button type="button" className={styles.textButton} onClick={() => { onErrors([]); onBack() }}>← Retour</button><button type="button" className={styles.primaryButton} disabled={slotsLoading || !draft.date || !draft.time || !canReview} onClick={stepNext}>Étape suivante <span aria-hidden="true">→</span></button></div></div>}
    {step === 3 && <div className={styles.wizardCard}><p className={styles.stepTitle}>3. Vérifiez les informations du rendez-vous</p><p className={styles.subtleText}>Vérifiez votre sélection avant de l’enregistrer.</p><dl className={styles.reviewList}><ReviewRow label="Conseiller" value={advisor.name} /><ReviewRow label="Motif" value={draft.reason || '—'} /><ReviewRow label="Format" value={draft.format ? formatLabels[draft.format] : '—'} /><ReviewRow label="Date et heure" value={draft.date ? `${formatDateLong(draft.date)} à ${draft.time}` : '—'} /><ReviewRow label="Durée" value="45 minutes" />{draft.format === 'agency' && <ReviewRow label="Agence" value={`${advisor.agencyName}, ${advisor.agencyAddress}`} />}{draft.notes && <ReviewRow label="Précisions" value={draft.notes} />}</dl><label className={styles.shareConsent}><input type="checkbox" checked={shared} onChange={(event) => { setShared(event.target.checked); onDraft({ approved: event.target.checked }) }} />J’accepte le partage de ces informations avec mon conseiller pour préparer cet échange.</label><p className={styles.localNote}>La demande sera enregistrée dans cet aperçu. Elle ne sera pas transmise au conseiller.</p>{(errors.length > 0 || formError) && <ErrorList errors={[...errors, ...(formError ? [formError] : [])]} />}<div className={styles.formActions}><button type="button" className={styles.textButton} onClick={() => { onStep(1); onErrors([]) }}>Modifier</button><button type="button" className={styles.primaryButton} disabled={!canReview || !shared || busy} onClick={stepNext}>{busy ? 'Enregistrement…' : view === 'reschedule' ? 'Confirmer les modifications' : 'Confirmer le rendez-vous'}</button></div></div>}
  </section>
}

function Stepper({ step, reschedule = false }: { step: 1 | 2 | 3 | 4; reschedule?: boolean }) {
  const labels = reschedule ? ['Informations', 'Date & heure', 'Vérification'] : ['Motif & format', 'Date & heure', 'Vérification', 'Confirmation']
  return <ol className={styles.stepper} aria-label="Étapes du rendez-vous">{labels.map((label, index) => { const number = index + 1; return <li key={label} className={number === step ? styles.stepCurrent : number < step ? styles.stepDone : ''} aria-current={number === step ? 'step' : undefined}><span>{number < step ? '✓' : number}</span><small>{label}</small></li> })}</ol>
}

function AppointmentConfirmation({ appointment, advisor, onView, onHome, onCalendar }: { appointment: Appointment; advisor: Advisor; onView: () => void; onHome: () => void; onCalendar: () => void }) {
  return <section className={styles.confirmationCard} aria-labelledby="appointment-confirmed"><span className={`${styles.confirmationIcon} ${styles.tone_teal}`}><Icon name="calendar" size={25} /></span><p className={styles.eyebrow}>DEMANDE ENREGISTRÉE</p><h1 id="appointment-confirmed">Votre rendez-vous est enregistré</h1><p>Il apparaît dans cet aperçu. Il n’a pas été transmis à {advisor.name} et n’est pas confirmé par l’agence.</p><dl className={styles.confirmationSummary}><div><dt>Référence</dt><dd>{appointment.reference}</dd></div><div><dt>Date et heure</dt><dd>{formatDateLong(appointment.date)} à {appointment.time}</dd></div><div><dt>Durée</dt><dd>{appointment.durationMinutes} minutes</dd></div><div><dt>Motif</dt><dd>{appointment.reason}</dd></div><div><dt>Conseiller</dt><dd>{advisor.name}</dd></div><div><dt>Format</dt><dd>{formatLabels[appointment.format]}</dd></div></dl><div className={styles.formActions}><button type="button" className={styles.outlineButton} onClick={onHome}>Retour à mon conseiller</button><button type="button" className={styles.outlineButton} onClick={onCalendar}><Icon name="calendar" size={15} /> Ajouter à mon agenda</button><button type="button" className={styles.primaryButton} onClick={onView}>Voir le rendez-vous</button></div></section>
}

function AppointmentsView({ appointments, activeTab, onTab, onOpen, onReschedule, onCancel, onBook }: { appointments: Appointment[]; activeTab: 'upcoming' | 'history'; onTab: (tab: 'upcoming' | 'history') => void; onOpen: (appointment: Appointment) => void; onReschedule: (appointment: Appointment) => void; onCancel: (appointment: Appointment) => void; onBook: () => void }) {
  return <section className={styles.appointmentsPage} aria-labelledby="appointments-title"><div className={styles.sectionTitle}><div><p className={styles.eyebrow}>ESPACE CONSEILLER</p><h1 id="appointments-title">Mes rendez-vous</h1><p>Consultez et gérez vos rendez-vous avec votre conseiller.</p></div><button type="button" className={styles.primaryButton} onClick={onBook}><Icon name="plus" size={15} /> Prendre rendez-vous</button></div><div className={styles.appointmentTabs} role="tablist" aria-label="Rendez-vous à venir ou historique"><button type="button" role="tab" aria-selected={activeTab === 'upcoming'} className={activeTab === 'upcoming' ? styles.filterActive : ''} onClick={() => onTab('upcoming')}>À venir</button><button type="button" role="tab" aria-selected={activeTab === 'history'} className={activeTab === 'history' ? styles.filterActive : ''} onClick={() => onTab('history')}>Historique</button></div>{appointments.length ? <div className={styles.appointmentList}>{appointments.map((item) => <AppointmentRow key={item.id} appointment={item} onOpen={() => onOpen(item)} onReschedule={() => onReschedule(item)} onCancel={() => onCancel(item)} />)}</div> : <EmptyPanel title={activeTab === 'upcoming' ? 'Aucun rendez-vous à venir' : 'Aucun rendez-vous dans l’historique'} action={activeTab === 'upcoming' ? 'Prendre rendez-vous' : 'Retour à mes rendez-vous'} onAction={activeTab === 'upcoming' ? onBook : () => onTab('upcoming')} />}</section>
}

function AppointmentDetails({ appointment, advisor, onBack, onReschedule, onCancel, onCalendar }: { appointment: Appointment; advisor: Advisor; onBack: () => void; onReschedule: () => void; onCancel: () => void; onCalendar: () => void }) {
  const editable = appointment.status === 'confirmed' && appointment.date >= getParisDateKey()
  return <section className={styles.detailPage} aria-labelledby="appointment-detail-title"><button type="button" className={styles.backLink} onClick={onBack}>← Retour à mes rendez-vous</button><article className={styles.detailCard}><div className={styles.detailHeading}><span className={styles.appointmentIcon}><Icon name="calendar" size={20} /></span><div><p className={styles.eyebrow}>{appointment.reference}</p><h1 id="appointment-detail-title">{appointment.reason}</h1><p>{formatDateLong(appointment.date)} à {appointment.time}</p></div><StatusBadge status={appointment.status} /></div><dl className={styles.reviewList}><ReviewRow label="Conseiller" value={advisor.name} /><ReviewRow label="Motif" value={appointment.reason} /><ReviewRow label="Date" value={formatDateLong(appointment.date)} /><ReviewRow label="Heure" value={appointment.time} /><ReviewRow label="Durée" value={`${appointment.durationMinutes} minutes`} /><ReviewRow label="Format" value={formatLabels[appointment.format]} />{appointment.format === 'agency' && <ReviewRow label="Lieu" value={`${advisor.agencyName} · ${advisor.agencyAddress}`} />}{appointment.notes && <ReviewRow label="Notes" value={appointment.notes} />}</dl>{!editable && <p className={styles.subtleText}>Ce rendez-vous est consultable dans l’historique, mais ne peut plus être modifié.</p>}<div className={styles.formActions}><button type="button" className={styles.outlineButton} onClick={onBack}>Retour</button><button type="button" className={styles.outlineButton} onClick={onCalendar}>Ajouter à mon agenda</button>{editable && <><button type="button" className={styles.outlineButton} onClick={onReschedule}>Modifier</button><button type="button" className={styles.dangerButton} onClick={onCancel}>Annuler le rendez-vous</button></>}</div><p className={styles.localNote}>Les demandes effectuées dans cet aperçu ne sont pas transmises au conseiller ou à l’agence.</p></article></section>
}

function CancelAppointmentDialog({ appointment, advisor, busy, onCancel, onConfirm }: { appointment: Appointment; advisor: Advisor; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { cancelRef.current?.focus() }, [])
  return <div className={styles.dialogBackdrop} onMouseDown={(event) => { if (event.currentTarget === event.target && !busy) onCancel() }}><section className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="cancel-appointment-title"><span className={`${styles.confirmationIcon} ${styles.tone_orange}`}>!</span><h2 id="cancel-appointment-title">Annuler ce rendez-vous ?</h2><p>{appointment.reason} · {formatDateLong(appointment.date)} à {appointment.time} · {formatLabels[appointment.format]} · {advisor.name}</p><p>La demande d’annulation sera enregistrée dans cet aperçu sans être transmise.</p><div className={styles.formActions}><button ref={cancelRef} type="button" className={styles.outlineButton} onClick={onCancel} disabled={busy}>Conserver mon rendez-vous</button><button type="button" className={styles.dangerButton} onClick={onConfirm} disabled={busy}>{busy ? 'Enregistrement…' : 'Confirmer l’annulation'}</button></div></section></div>
}

function EmptyPanel({ title, action, onAction }: { title: string; action: string; onAction: () => void }) { return <div className={styles.emptyPanel}><span aria-hidden="true">◷</span><h2>{title}</h2><button type="button" className={styles.outlineButton} onClick={onAction}>{action}</button></div> }
function ErrorList({ errors }: { errors: string[] }) { return errors.length ? <ul className={styles.formErrorList} role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul> : null }
function ReviewRow({ label, value }: { label: string; value: string }) { return <div className={styles.reviewRow}><dt>{label}</dt><dd>{value}</dd></div> }
function formatRelative(value: string) { return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(value)) }
function formatBytes(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} Ko` : `${(bytes / (1024 * 1024)).toFixed(1)} Mo` }
