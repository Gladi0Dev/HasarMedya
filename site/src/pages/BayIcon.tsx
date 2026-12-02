// Line instruments for the three workshop bays.

export function BayIcon({ kind }: { kind: 'wizard' | 'forum' | 'trivia' }) {
  return (
    <svg className="bay__icon" viewBox="0 0 64 64" aria-hidden="true">
      {kind === 'wizard' && (
        <>
          {/* Navigation reticle */}
          <circle cx="32" cy="32" r="22" />
          <circle cx="32" cy="32" r="12" className="soft" />
          <path d="M32 4v10M32 50v10M4 32h10M50 32h10" />
          <path d="M32 24l6 8-6 8-6-8z" className="accent" />
        </>
      )}
      {kind === 'forum' && (
        <>
          {/* Two comm channels */}
          <path d="M8 12h32v20H22l-8 7v-7H8z" />
          <path d="M28 30v8h18l8 7v-7h2V20h-12" className="soft" />
          <path d="M15 20h18M15 25h11" className="accent" />
        </>
      )}
      {kind === 'trivia' && (
        <>
          {/* Sim target */}
          <path d="M32 6l22 13v26L32 58 10 45V19z" />
          <path d="M26 26a6 6 0 1 1 9 5c-2 1-3 2-3 5" className="accent" />
          <circle cx="32" cy="43" r="1.6" className="dot" />
        </>
      )}
    </svg>
  )
}
