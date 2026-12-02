import { useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'

interface SwitchProps {
  id: string
  label: string
  checked: boolean
  onChange: (on: boolean) => void
}

export function Switch({ id, label, checked, onChange }: SwitchProps) {
  const bleeps = useBleeps<SoundName>()
  return (
    <div className="setting">
      <span className="setting__label" id={`${id}-label`}>
        {label}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        className="switch"
        onClick={() => {
          onChange(!checked)
          bleeps.click?.play()
        }}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  )
}
