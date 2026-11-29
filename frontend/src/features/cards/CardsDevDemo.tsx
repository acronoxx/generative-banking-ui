import { GenerativeRenderer } from '../../generative/GenerativeRenderer'

export default function CardsDevDemo() {
  return <><h1 className="sr-only" id="cards-demo-title" tabIndex={-1}>Aperçu de la gestion des cartes bancaires</h1><GenerativeRenderer command={{ type: 'card-management' }} /></>
}
