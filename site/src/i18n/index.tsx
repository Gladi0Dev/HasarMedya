import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react'

import { local } from '../lib/storage'
import { type Messages, en } from './en'
import { tr } from './tr'

// Register new languages here.
export const dictionaries = { en, tr } satisfies Record<string, Messages>
export type Locale = keyof typeof dictionaries

interface I18n {
  locale: Locale
  t: Messages
  setLocale: (locale: Locale) => void
  available: Locale[]
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = local.get<string | null>('locale', null)
    if (saved && saved in dictionaries) return saved as Locale
    // First visit: follow the browser's language when we speak it.
    const browser = (navigator.language || 'en').slice(0, 2).toLowerCase()
    return browser in dictionaries ? (browser as Locale) : 'en'
  })

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo<I18n>(
    () => ({
      locale,
      t: dictionaries[locale],
      available: Object.keys(dictionaries) as Locale[],
      setLocale: (next) => {
        setLocaleState(next)
        local.set('locale', next)
      }
    }),
    [locale]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}

/** Shortcut for the current dictionary. */
export function useT(): Messages {
  return useI18n().t
}
