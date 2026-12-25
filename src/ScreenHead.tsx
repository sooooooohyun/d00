import type { ReactNode } from 'react'
import Icon from './Icon.tsx'

type Props = { title: string; onBack: () => void; backLabel?: string; note?: string; action?: ReactNode }

export default function ScreenHead({ title, onBack, backLabel = '뒤로', note, action }: Props) {
  return (
    <header className="screen-head">
      <button type="button" className="icon-button" aria-label={backLabel} onClick={onBack}><Icon name="back" /></button>
      <h1>{title}</h1>
      {note && <span>{note}</span>}
      {action}
    </header>
  )
}
