import { cx } from '@arwes/react'

import { useT } from '../../i18n'
import { GAME_MARKS, statusOf, toggled } from './types'
import { useMarks } from './hooks'
import './library.css'

/**
 * "I want to play it / I played it / Not interested" for one game. Pressing the chosen button again
 * removes the mark. Suggestions read these marks (recommend/feedback.ts).
 */
export function GameMarks({ gameId, name, small }: { gameId: string; name: string; small?: boolean }) {
  const t = useT()
  const { marks, set } = useMarks()
  const current = statusOf(marks, 'game', gameId)
  return (
    <div className={cx('marks', small && 'marks--small')} role="group" aria-label={t.library.marksFor(name)}>
      {GAME_MARKS.map((s) => (
        <button
          key={s}
          type="button"
          className={cx('marks__btn', `is-${s}`, current === s && 'is-on')}
          aria-pressed={current === s}
          onClick={() => void set('game', gameId, toggled(current, s))}
        >
          {t.library.marks[s]}
        </button>
      ))}
    </div>
  )
}
