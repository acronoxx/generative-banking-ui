import { GenerativeRenderer } from '../../generative/GenerativeRenderer'

export default function InsuranceDevDemo() {
  return <><h1 className="sr-only" id="insurance-demo-title" tabIndex={-1}>Gestion des assurances</h1><GenerativeRenderer command={{ type: 'insurance-management' }} /></>
}
