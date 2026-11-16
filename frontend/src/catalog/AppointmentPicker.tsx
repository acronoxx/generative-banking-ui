// Advisor and appointment slots (data: get_advisor and get_appointment_slots).
// Choosing a slot books nothing yet: the backend has no route to book an appointment.

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { useState } from 'react'
import { type CatalogEntry, bindable, formatSlot, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './AppointmentPicker.module.css'

// Same fields as AppointmentSlot (backend/app/schemas/advisors.py)
type Slot = { start: string; end: string }
type Props = { advisorName: string; specialisation?: string | null; slots: Slot[] }

function Picker({ props }: { props: Props }) {
  const [chosen, setChosen] = useState<string | null>(null)

  return (
    <div className={ui.card}>
      <div className={ui.title}>Rendez-vous avec {props.advisorName}</div>
      {props.specialisation && <span className={ui.muted}>{props.specialisation}</span>}
      {chosen ? (
        <p className={styles.chosen} role="status">
          Créneau choisi : <strong>{chosen}</strong>. La réservation en ligne n’est pas encore disponible.
        </p>
      ) : (
        <div className={ui.buttons} role="group" aria-label="Créneaux disponibles">
          {props.slots.map((slot) => (
            <button key={slot.start} type="button" className={ui.button} onClick={() => setChosen(formatSlot(slot.start))}>
              {formatSlot(slot.start)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const AppointmentPicker: CatalogEntry = {
  definition: {
    description:
      'Advisor name and buttons to choose one of the appointment slots. ' +
      'Bind advisorName to the get_advisor result and slots to the whole get_appointment_slots result.',
    props: props({
      advisorName: DynamicStringSchema.describe('Name of the advisor: bind to name in the get_advisor result'),
      specialisation: DynamicStringSchema.optional().describe('Specialisation: bind to specialisation in the get_advisor result'),
      slots: bindable(z.array(z.object({ start: z.string(), end: z.string() }))).describe(
        'Slots: bind to the get_appointment_slots result',
      ),
    }),
  },
  render: Picker,
}
