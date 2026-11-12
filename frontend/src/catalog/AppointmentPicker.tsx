// Advisor and appointment slots (data: get_advisor and get_appointment_slots).
// Choosing a slot books nothing yet: the backend has no route to book an appointment.

import { DynamicStringSchema } from '@copilotkit/a2ui-renderer'
import { useState } from 'react'
import { type CatalogEntry, props, z } from './schema'
import ui from './catalog.module.css'
import styles from './AppointmentPicker.module.css'

type Props = { advisorName: string; specialisation?: string; slots: string[] }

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
            <button key={slot} type="button" className={ui.button} onClick={() => setChosen(slot)}>
              {slot}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const AppointmentPicker: CatalogEntry = {
  definition: {
    description: 'Advisor name and buttons to choose one of the appointment slots.',
    props: props({
      advisorName: DynamicStringSchema.describe('Name of the advisor, as returned by get_advisor'),
      specialisation: DynamicStringSchema.optional().describe('Specialisation of the advisor, if any'),
      slots: z.array(z.string()).describe('Slots formatted in French, for example « jeudi 30/10 à 10h00 »'),
    }),
  },
  render: Picker,
}
