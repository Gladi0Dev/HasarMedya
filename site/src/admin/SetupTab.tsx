import { useState } from 'react'
import { cx } from '@arwes/react'

import { contentMode, serialize, useContentState } from '../content/store'
import { CONTENT_KEYS } from '../content/types'
import { backend, backendEnabled, discordCallbackUrl, siteUrl } from '../features/backend/config'
import { useT } from '../i18n'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { CopyRow, TextInput, downloadFile } from './fields'
import { testRawgKey } from './rawg'
import { saveAdminSettings, useAdminSettings } from './settings'

type Result = { tone: 'ok' | 'error'; text: string } | null

function Status({ result }: { result: Result }) {
  if (!result) return null
  return (
    <p className={cx('status-line', `status-line--${result.tone}`)} role="status">
      {result.text}
    </p>
  )
}

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <>
      <h3 className="editor__subtitle">{title}</h3>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </>
  )
}

export function SetupTab() {
  const t = useT()
  const s = t.admin.setup
  const settings = useAdminSettings()
  const content = useContentState()
  const [rawgKey, setRawgKey] = useState(settings.rawgKey)
  const [rawgResult, setRawgResult] = useState<Result>(null)
  const [busy, setBusy] = useState(false)

  const saveRawg = async () => {
    saveAdminSettings({ ...settings, rawgKey: rawgKey.trim() })
    setBusy(true)
    try {
      setRawgResult((await testRawgKey(rawgKey.trim())) ? { tone: 'ok', text: s.rawg.ok } : { tone: 'error', text: s.rawg.failed })
    } catch {
      setRawgResult({ tone: 'error', text: s.rawg.failed })
    }
    setBusy(false)
  }

  return (
    <div className="connections">
      <Panel frame="kranox" className="editor">
        <h2 className="editor__title">{s.server.title}</h2>
        <dl className="checks">
          <div>
            <dt>{s.server.status}</dt>
            <dd className={backendEnabled ? 'is-ok' : 'is-missing'}>{backendEnabled ? s.server.connected : s.server.missing}</dd>
          </div>
          {backendEnabled && (
            <div>
              <dt>{s.server.project}</dt>
              <dd>
                <code>{backend.url}</code>
              </dd>
            </div>
          )}
        </dl>
        <p className="editor__body">{s.server.modes[contentMode]}</p>
        {!backendEnabled && <Steps title={s.howTo} steps={s.server.steps} />}
        <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="text-link">
          Supabase Dashboard
        </a>
      </Panel>

      <Panel frame="kranox" className="editor">
        <h2 className="editor__title">{s.discord.title}</h2>
        <p className="editor__body">{s.discord.body}</p>
        {backendEnabled ? (
          <>
            <p className="field__label">{s.discord.callback}</p>
            <CopyRow id="discord-callback" value={discordCallbackUrl} />
            <p className="field__label">{s.discord.siteUrl}</p>
            <CopyRow id="site-url" value={`${siteUrl()}**`} />
          </>
        ) : (
          <p className="afield__hint">{s.discord.needServer}</p>
        )}
        <Steps title={s.howTo} steps={s.discord.steps} />
        <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer" className="text-link">
          Discord Developer Portal
        </a>
      </Panel>

      <Panel frame="kranox" className="editor">
        <h2 className="editor__title">{s.rawg.title}</h2>
        <p className="editor__body">{s.rawg.body}</p>
        <TextInput id="rawg-key" label={s.rawg.key} type="password" value={rawgKey} onChange={setRawgKey} />
        <div className="editor__actions">
          <Button tone="signal" onClick={() => void saveRawg()} disabled={busy}>
            {s.rawg.test}
          </Button>
          <a href="https://rawg.io/apidocs" target="_blank" rel="noreferrer" className="text-link">
            {s.rawg.getKey}
          </a>
        </div>
        <Status result={rawgResult} />
      </Panel>

      {content.content && (
        <Panel frame="kranox" className="editor">
          <h2 className="editor__title">{s.backup.title}</h2>
          <p className="editor__body">{s.backup.body}</p>
          <div className="backup">
            {CONTENT_KEYS.map((key) => (
              <Button key={key} size="small" onClick={() => downloadFile(`${key}.json`, serialize(content.content![key]))}>
                {key}.json
              </Button>
            ))}
          </div>
        </Panel>
      )}
    </div>
  )
}
