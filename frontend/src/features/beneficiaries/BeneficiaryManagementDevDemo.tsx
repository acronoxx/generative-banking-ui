import { GenerativeRenderer } from '../../generative/GenerativeRenderer'

export default function BeneficiaryManagementDevDemo() {
  return <><h1 className="sr-only" id="beneficiaries-demo-title" tabIndex={-1}>Aperçu de la gestion des bénéficiaires</h1><GenerativeRenderer command={{ type: 'beneficiary-management' }} /></>
}
