import type { InsuranceContract, InsuranceProduct } from '../types'

const formula = (id: string, name: string, monthlyPriceCents: number, summary: string, guarantees: string[]) => ({ id, name, monthlyPriceCents, summary, guarantees })
const paymentAccount = { id: 'debitAccountId', label: 'Compte de prélèvement', type: 'select' as const, required: true, options: ['courant'] }
const toLocalDateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const nextPayment = new Date()
nextPayment.setMonth(nextPayment.getMonth() + 1, 5)
const scheduledEnd = new Date()
scheduledEnd.setDate(scheduledEnd.getDate() + 32)
const nextPaymentDate = toLocalDateValue(nextPayment)
const scheduledEndDate = toLocalDateValue(scheduledEnd)

export const mockInsuranceProducts: InsuranceProduct[] = [
  {
    id: 'home', name: 'Assurance Habitation', category: 'home', icon: 'home',
    description: 'Protégez votre résidence principale ou secondaire, locataire ou propriétaire.',
    features: ['Incendie, explosion et dégâts des eaux', 'Dommages aux biens et responsabilité civile', 'Assistance et dépannage d’urgence'],
    guarantees: ['Incendie et événements climatiques', 'Dégâts des eaux et bris de glace', 'Responsabilité civile vie privée', 'Assistance d’urgence à domicile'],
    exclusions: ['Dommages intentionnels', 'Biens professionnels non déclarés'], deductibles: ['Franchise générale : 120 €', 'Dégât des eaux : 180 €'],
    formulas: [formula('essential', 'Essentielle', 1290, 'Les protections essentielles pour votre logement.', ['Incendie et dégâts des eaux', 'Responsabilité civile']), formula('comfort', 'Confort', 2240, 'Une couverture complète au quotidien.', ['Garanties Essentielle', 'Bris de glace et assistance']), formula('premium', 'Premium', 2990, 'Des garanties renforcées et une assistance étendue.', ['Garanties Confort', 'Valeur à neuf étendue'])],
    options: [{ id: 'garden', name: 'Jardin & équipements extérieurs', description: 'Protection des équipements extérieurs déclarés.', monthlyPriceCents: 350 }],
    fields: [{ id: 'housingType', label: 'Type de logement', type: 'select', required: true, options: ['Appartement', 'Maison'] }, { id: 'address', label: 'Adresse du logement', type: 'text', required: true, placeholder: 'Adresse complète' }, { id: 'area', label: 'Surface (m²)', type: 'number', required: true }, { id: 'rooms', label: 'Nombre de pièces', type: 'number', required: true }, { id: 'effectiveDate', label: 'Date de prise d’effet', type: 'date', required: true }, paymentAccount],
  },
  {
    id: 'travel', name: 'Assurance Voyage & Mobilité', category: 'travel', icon: 'travel',
    description: 'Partez l’esprit libre : assistance médicale d’urgence, bagages protégés et couverture annulation.',
    features: ['Frais médicaux à l’étranger', 'Rapatriement sanitaire', 'Bagages et annulation'],
    guarantees: ['Frais médicaux mondiaux d’urgence', 'Rapatriement sanitaire', 'Annulation selon la formule choisie', 'Retard et perte de bagages en option'],
    exclusions: ['Voyage déjà commencé à la souscription', 'Activités exclues non déclarées'], deductibles: ['Frais médicaux : selon la formule', 'Bagages : franchise de 50 €'],
    formulas: [formula('essential', 'Essentielle', 790, 'Une protection simple pour partir serein.', ['Frais médicaux d’urgence', 'Assistance et rapatriement']), formula('comfort', 'Confort', 1490, 'Une couverture équilibrée pour vos déplacements.', ['Garanties Essentielle', 'Annulation et bagages']), formula('premium', 'Premium', 2290, 'Une protection étendue pour voyager en toute tranquillité.', ['Garanties Confort', 'Plafonds renforcés et assistance prioritaire'])],
    options: [{ id: 'baggage', name: 'Bagages Zen & Matériel High-Tech', description: 'Protection complémentaire des bagages et appareils déclarés.', monthlyPriceCents: 250 }, { id: 'sports', name: 'Assistance Neige & Sports Extrêmes', description: 'Assistance pour les activités sportives couvertes.', monthlyPriceCents: 300 }],
    fields: [{ id: 'destination', label: 'Destination principale', type: 'text', required: true, placeholder: 'Ex. Europe' }, { id: 'startDate', label: 'Date de début', type: 'date', required: true }, { id: 'endDate', label: 'Date de fin', type: 'date', required: true }, { id: 'insuredCount', label: 'Nombre de personnes assurées', type: 'number', required: true }, paymentAccount],
  },
  {
    id: 'payment', name: 'Protection Moyens de Paiement', category: 'banking', icon: 'banking',
    description: 'Sécurisez vos cartes, chèques et moyens de paiement du quotidien.',
    features: ['Opposition et assistance', 'Protection des achats éligibles', 'Conseils en cas de fraude'],
    guarantees: ['Assistance opposition carte', 'Achats réglés avec un moyen couvert', 'Accompagnement en cas d’utilisation frauduleuse'],
    exclusions: ['Opérations autorisées par le titulaire', 'Achats non réglés avec un moyen couvert'], deductibles: ['Achats : franchise de 30 €'],
    formulas: [formula('essential', 'Essentielle', 490, 'Une aide en cas de perte ou d’opposition.', ['Assistance opposition', 'Conseils dédiés']), formula('comfort', 'Confort', 890, 'Une protection étendue des moyens de paiement.', ['Garanties Essentielle', 'Protection des achats éligibles']), formula('premium', 'Premium', 1290, 'Un accompagnement renforcé en cas d’incident.', ['Garanties Confort', 'Assistance prioritaire'])],
    options: [{ id: 'devices', name: 'Achats High-Tech', description: 'Extension aux équipements éligibles.', monthlyPriceCents: 200 }],
    fields: [{ id: 'protectedCard', label: 'Carte à protéger', type: 'select', required: true, options: ['Visa Premier •••• 4829', 'Visa Classic •••• 7351'] }, { id: 'effectiveDate', label: 'Date de prise d’effet', type: 'date', required: true }, paymentAccount],
  },
  {
    id: 'accidents', name: 'Garantie des Accidents de la Vie', category: 'daily-life', icon: 'life',
    description: 'Accompagnez votre foyer face aux conséquences des accidents de la vie privée.',
    features: ['Accidents de la vie courante', 'Accompagnement et assistance', 'Protection de la famille'],
    guarantees: ['Accidents de la vie privée', 'Accompagnement dans les démarches', 'Assistance selon la formule'],
    exclusions: ['Accidents liés à une activité professionnelle', 'Situations exclues selon la formule'], deductibles: ['Seuil et franchise selon la formule'],
    formulas: [formula('essential', 'Essentielle', 590, 'Les repères essentiels pour le foyer.', ['Accidents de la vie privée', 'Conseils et assistance']), formula('comfort', 'Confort', 990, 'Une couverture familiale élargie.', ['Garanties Essentielle', 'Assistance renforcée']), formula('premium', 'Premium', 1490, 'Un accompagnement étendu au quotidien.', ['Garanties Confort', 'Services complémentaires'])],
    options: [{ id: 'legal', name: 'Soutien administratif', description: 'Accompagnement dans les démarches après un accident.', monthlyPriceCents: 200 }],
    fields: [{ id: 'insuredCount', label: 'Nombre de personnes assurées', type: 'number', required: true }, { id: 'effectiveDate', label: 'Date de prise d’effet', type: 'date', required: true }, paymentAccount],
  },
]

// Two active contracts total exactly 48,30 €/month. The travel contract remains visible in history,
// but a scheduled cancellation is excluded from both active-contract and monthly-charge KPIs.
export const mockInsuranceContracts: InsuranceContract[] = [
  { id: 'contract-home-001', reference: 'HAB-2026-001', productId: 'home', formulaId: 'comfort', optionIds: [], monthlyPriceCents: 2240, status: 'active', effectiveDate: '2024-12-15', nextPaymentDate, details: { housingType: 'Appartement', address: '12 rue des Tilleuls, 75000 Paris', area: '84', rooms: '4', effectiveDate: '2024-12-15', debitAccountId: 'courant' } },
  { id: 'contract-payment-002', reference: 'MPA-2026-002', productId: 'payment', formulaId: 'premium', optionIds: [], monthlyPriceCents: 2590, status: 'active', effectiveDate: '2025-04-01', nextPaymentDate, details: { protectedCard: 'Visa Premier •••• 4829', effectiveDate: '2025-04-01', debitAccountId: 'courant' } },
  { id: 'contract-travel-003', reference: 'VOY-2026-003', productId: 'travel', formulaId: 'essential', optionIds: [], monthlyPriceCents: 790, status: 'cancellation-scheduled', effectiveDate: '2025-08-01', nextPaymentDate, endDate: scheduledEndDate, details: { destination: 'Europe', startDate: '2025-08-01', endDate: scheduledEndDate, insuredCount: '1', debitAccountId: 'courant' }, cancellationReason: 'Changement d’assureur' },
]

export const categoryLabels = {
  home: 'Habitation', travel: 'Voyage & Déplacements', banking: 'Protection bancaire', 'daily-life': 'Vie quotidienne',
} as const
