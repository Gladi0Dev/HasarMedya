import { useEffect, useRef, useState } from 'react'

import { saveContent, useContent } from '../content/store'
import { type EvaContent, type EvaRemote, type EvaSemantic, type FaqEntry, type Text, pick } from '../content/types'
import { DEFAULT_SEMANTIC_ID } from '../features/eva/semantic'
import { useI18n, useT } from '../i18n'
import { showToast } from '../lib/toast'
import { type Playback, listVoices, speak } from '../lib/voice'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { Collection, type EditorProps } from './Collection'
import { EvaStats } from './EvaStats'
import { Bilingual, Field, TextInput, saveErrorText, savedText } from './fields'

// Admin → E.V.A: the assistant's name, messages, voice and model (eva.json),
// and the questions she answers (faq.json).

const blank = (): Text => ({ en: '' })
const filled = (x: Text | undefined) => Boolean(x && x.en.trim())
const LANGS = ['en', 'tr'] as const
// Content saved before smart search existed has no `semantic` field.
const DEFAULT_SEMANTIC: EvaSemantic = { enabled: true, id: DEFAULT_SEMANTIC_ID }
// Same for the AI answers: older content counts as on.
const DEFAULT_REMOTE: EvaRemote = { enabled: true }

export function EvaTab() {
  const t = useT()
  const { locale } = useI18n()
  const a = t.admin.eva
  // "Add as FAQ" in the statistics opens the FAQ editor below with the question filled in.
  const [draft, setDraft] = useState<{ key: number; item: FaqEntry } | undefined>()
  return (
    <>
      <p className="afield__hint tab-intro">{a.intro}</p>
      <EvaStats
        onAddFaq={(question, lang) =>
          setDraft({
            key: (draft?.key ?? 0) + 1,
            // The question goes in the language it was asked in; English is required, so a Turkish question fills both until it is translated.
            item: { id: '', question: lang === 'tr' ? { en: question, tr: question } : { en: question }, answer: blank() }
          })
        }
      />
      <EvaSettings />
      <h2 className="editor__title eva-admin__faq-title">{a.faq}</h2>
      <p className="afield__hint tab-intro">{a.faqIntro}</p>
      <Collection
        contentKey="faq"
        startWith={draft}
        reorderable
        searchText={(f) => `${pick(f.question, locale)} ${f.keywords?.en ?? ''} ${f.keywords?.tr ?? ''}`}
        idFrom={(f) => f.question.en}
        renderRow={(f) => (
          <span className="row__text">
            <span className="row__title">{pick(f.question, locale)}</span>
            <span className="row__meta">{pick(f.answer, locale)}</span>
          </span>
        )}
        create={(): FaqEntry => ({ id: '', question: blank(), answer: blank() })}
        validate={(f) => {
          if (!filled(f.question)) return t.admin.required(a.question)
          if (!filled(f.answer)) return t.admin.required(a.answer)
          return null
        }}
        Editor={FaqEditor}
      />
    </>
  )
}

function FaqEditor({ value: f, onChange }: EditorProps<FaqEntry>) {
  const a = useT().admin.eva
  const set = <K extends keyof FaqEntry>(key: K, val: FaqEntry[K]) => {
    const next = { ...f, [key]: val }
    if (!next.link) delete next.link
    if (next.keywords && !next.keywords.en && !next.keywords.tr) delete next.keywords
    onChange(next)
  }
  return (
    <div className="form-grid">
      <Bilingual id="faq-question" label={a.question} value={f.question} onChange={(v) => set('question', v)} />
      <Bilingual id="faq-keywords" label={a.keywords} hint={a.keywordsHint} value={f.keywords} onChange={(v) => set('keywords', v)} />
      <Bilingual id="faq-answer" label={a.answer} value={f.answer} onChange={(v) => set('answer', v)} multiline />
      <TextInput id="faq-link" label={a.link} hint={a.linkHint} value={f.link ?? ''} onChange={(v) => set('link', v.trim() || undefined)} />
    </div>
  )
}

function EvaSettings() {
  const t = useT()
  const a = t.admin.eva
  const content = useContent()
  const [value, setValue] = useState<EvaContent>(() => content!.eva)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [voices, setVoices] = useState<Record<string, SpeechSynthesisVoice[]>>({})
  const testing = useRef<Playback | null>(null)

  useEffect(() => {
    void Promise.all(LANGS.map((l) => listVoices(l))).then(([en, tr]) => setVoices({ en, tr }))
    return () => testing.current?.stop()
  }, [])

  const voice = value.voice
  const semantic = { ...DEFAULT_SEMANTIC, ...value.semantic }
  const remote = { ...DEFAULT_REMOTE, ...value.remote }
  const setSemantic = (patch: Partial<EvaSemantic>) => setValue({ ...value, semantic: { ...semantic, ...patch } })
  const setVoice = (patch: Partial<EvaContent['voice']>) => setValue({ ...value, voice: { ...voice, ...patch } })

  const test = (lang: 'en' | 'tr') => {
    testing.current?.stop()
    testing.current = speak(a.testLine[lang], lang, null, { pitch: voice.pitch, rate: voice.rate, voiceName: voice.voices?.[lang] })
  }

  const save = async () => {
    setBusy(true)
    try {
      await saveContent('eva', value)
      setError(null)
      showToast(savedText(t, 'eva'))
    } catch (err) {
      setError(saveErrorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel frame="kranox" className="editor editor--solo">
      <div className="form-grid">
        <h3 className="eva-admin__group">{a.settings}</h3>
        <TextInput id="eva-name" label={a.name} value={value.name} onChange={(v) => setValue({ ...value, name: v })} />
        <Bilingual id="eva-greeting" label={a.greeting} value={value.greeting} onChange={(v) => setValue({ ...value, greeting: v })} multiline />
        <Bilingual
          id="eva-fallback"
          label={a.fallback}
          hint={a.fallbackHint}
          value={value.fallback}
          onChange={(v) => setValue({ ...value, fallback: v })}
          multiline
        />

        <h3 className="eva-admin__group">{a.voice}</h3>
        <label className="check">
          <input type="checkbox" checked={voice.enabled} onChange={(e) => setVoice({ enabled: e.target.checked })} />
          {a.voiceEnabled}
        </label>
        <p className="afield__hint">{a.voiceEnabledHint}</p>
        {LANGS.map((lang) => (
          <div key={lang} className="inline-fields eva-admin__voice">
            <Field id={`eva-voice-${lang}`} label={a.voiceFor(lang === 'en' ? t.admin.english : t.admin.turkish)} className="grow">
              <select
                id={`eva-voice-${lang}`}
                className="input"
                value={voice.voices?.[lang] ?? ''}
                onChange={(e) => {
                  const voicesByLang = { ...voice.voices, [lang]: e.target.value || undefined }
                  if (!voicesByLang.en) delete voicesByLang.en
                  if (!voicesByLang.tr) delete voicesByLang.tr
                  setVoice({ voices: Object.keys(voicesByLang).length ? voicesByLang : undefined })
                }}
              >
                <option value="">{a.voiceDefault}</option>
                {/* Keep a saved voice in the list even if this computer doesn't have it. */}
                {voice.voices?.[lang] && !voices[lang]?.some((v) => v.name === voice.voices?.[lang]) && (
                  <option value={voice.voices[lang]}>{voice.voices[lang]}</option>
                )}
                {(voices[lang] ?? []).map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            </Field>
            <Button size="small" onClick={() => test(lang)}>
              {a.test}
            </Button>
          </div>
        ))}
        <p className="afield__hint">{a.voiceHint}</p>
        <div className="inline-fields">
          <Slider id="eva-pitch" label={a.pitch} min={0} max={2} value={voice.pitch} onChange={(v) => setVoice({ pitch: v })} />
          <Slider id="eva-rate" label={a.rate} min={0.5} max={2} value={voice.rate} onChange={(v) => setVoice({ rate: v })} />
        </div>

        <h3 className="eva-admin__group">{a.remote}</h3>
        <label className="check">
          <input type="checkbox" checked={remote.enabled} onChange={(e) => setValue({ ...value, remote: { ...remote, enabled: e.target.checked } })} />
          {a.remoteEnabled}
        </label>
        <p className="afield__hint">{a.remoteEnabledHint}</p>

        <h3 className="eva-admin__group">{a.semantic}</h3>
        <label className="check">
          <input type="checkbox" checked={semantic.enabled} onChange={(e) => setSemantic({ enabled: e.target.checked })} />
          {a.semanticEnabled}
        </label>
        <p className="afield__hint">{a.semanticEnabledHint}</p>
        <TextInput id="eva-semantic-id" label={a.semanticId} hint={a.semanticIdHint} value={semantic.id} onChange={(v) => setSemantic({ id: v.trim() })} />

        <h3 className="eva-admin__group">{a.model}</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={value.model.enabled}
            onChange={(e) => setValue({ ...value, model: { ...value.model, enabled: e.target.checked } })}
          />
          {a.modelEnabled}
        </label>
        <p className="afield__hint">{a.modelEnabledHint}</p>
        <TextInput
          id="eva-model"
          label={a.modelId}
          hint={a.modelIdHint}
          value={value.model.id}
          onChange={(v) => setValue({ ...value, model: { ...value.model, id: v.trim() } })}
        />
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <div className="editor__actions">
        <Button tone="signal" onClick={() => void save()} disabled={busy}>
          {busy ? t.admin.saving : t.admin.save}
        </Button>
      </div>
    </Panel>
  )
}

function Slider(props: { id: string; label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  const { id, label, min, max, value, onChange } = props
  return (
    <Field id={id} label={`${label}: ${value.toFixed(2)}`} className="grow">
      <input id={id} type="range" className="range" min={min} max={max} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </Field>
  )
}
