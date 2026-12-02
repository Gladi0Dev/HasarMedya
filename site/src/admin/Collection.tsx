import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { saveContent, useContent } from '../content/store'
import type { Content } from '../content/types'
import { useT } from '../i18n'
import { showToast } from '../lib/toast'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { ConfirmButton, saveErrorText, savedText, uniqueId } from './fields'

type ListKey = 'games' | 'trivia' | 'crew' | 'services' | 'works' | 'voices' | 'faq'
type Item = { id: string }

export interface EditorProps<T> {
  value: T
  onChange: (value: T) => void
  isNew: boolean
}

interface CollectionProps<K extends ListKey> {
  contentKey: K
  /** One line of text to search by. */
  searchText: (item: Content[K][number]) => string
  /** A row in the list. */
  renderRow: (item: Content[K][number]) => ReactNode
  /** A blank item for "Add". */
  create: () => Content[K][number]
  /** Base for the id of a new item, e.g. the game's name. */
  idFrom: (item: Content[K][number]) => string
  /** Returns an error message, or null when the item can be saved. `others` excludes the item itself. */
  validate: (item: Content[K][number], others: Content[K][number][]) => string | null
  Editor: (props: EditorProps<Content[K][number]>) => ReactNode
  reorderable?: boolean
  /** More buttons next to "Add", e.g. "Add many". */
  toolbarExtra?: ReactNode
  /** Shown in place of the editor, e.g. the "Add many" panel. */
  aside?: ReactNode
  /** Called when an item is opened for editing (to close the aside). */
  onEditStart?: () => void
  /** Opens the editor on a new item with these contents (e.g. a question picked from the statistics). Each request needs a new `key`. */
  startWith?: { key: number; item: Content[K][number] }
}

/**
 * List + editor for one content file. Edits happen on a local copy until
 * "Save", which writes the whole file and puts it on the site straight away.
 */
export function Collection<K extends ListKey>(props: CollectionProps<K>) {
  const { contentKey, searchText, renderRow, create, idFrom, validate, Editor, reorderable, toolbarExtra, aside, onEditStart, startWith } = props
  type T = Content[K][number]
  const t = useT()
  const bleeps = useBleeps<SoundName>()
  const content = useContent()
  const items = (content?.[contentKey] ?? []) as T[]

  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ item: T; isNew: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setConfirmDelete(false)
    setError(null)
    if (editing && window.matchMedia('(max-width: 959px)').matches) {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [editing?.isNew, editing && (editing.item as Item).id])

  // A request from outside ("Add as FAQ"): open the editor on the given item and bring it into view.
  useEffect(() => {
    if (!startWith) return
    onEditStart?.()
    setEditing({ item: startWith.item, isNew: true })
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [startWith?.key])

  const q = query.trim().toLocaleLowerCase()
  const visible = q ? items.filter((i) => searchText(i).toLocaleLowerCase().includes(q)) : items

  /** Writes the whole list. Returns false (and shows why) if the save failed. */
  const write = async (next: T[]): Promise<boolean> => {
    setBusy(true)
    try {
      await saveContent(contentKey, next as Content[K])
      return true
    } catch (err) {
      const message = saveErrorText(t, err)
      setError(message)
      showToast(message, 'error')
      bleeps.error?.play()
      return false
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (!editing || busy) return
    const others = items.filter((i) => editing.isNew || (i as Item).id !== (editing.item as Item).id)
    const problem = validate(editing.item, others)
    if (problem) {
      setError(problem)
      bleeps.error?.play()
      return
    }
    let item = editing.item
    let next: T[]
    if (editing.isNew) {
      const taken = new Set(items.map((i) => (i as Item).id))
      item = { ...item, id: uniqueId(idFrom(item), taken) }
      next = [...items, item]
    } else {
      next = items.map((i) => ((i as Item).id === (item as Item).id ? item : i))
    }
    if (!(await write(next))) return
    setEditing({ item, isNew: false })
    setError(null)
    bleeps.info?.play()
    showToast(savedText(t, contentKey))
  }

  const remove = async () => {
    if (!editing) return
    if (!(await write(items.filter((i) => (i as Item).id !== (editing.item as Item).id)))) return
    setEditing(null)
    showToast(t.admin.deleted)
  }

  const move = (index: number, delta: number) => {
    const next = [...items]
    const [it] = next.splice(index, 1)
    next.splice(index + delta, 0, it)
    void write(next)
  }

  return (
    <div className="collection">
      <div className="collection__list">
        <div className="collection__toolbar">
          <label className="sr-only" htmlFor={`${contentKey}-search`}>
            {t.admin.search}
          </label>
          <input
            id={`${contentKey}-search`}
            className="input"
            type="search"
            placeholder={t.admin.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button
            size="small"
            tone="signal"
            onClick={() => {
              onEditStart?.()
              setEditing({ item: create(), isNew: true })
            }}
          >
            {t.admin.add[contentKey]}
          </Button>
          {toolbarExtra}
        </div>

        {visible.length === 0 ? (
          <p className="empty">{items.length === 0 ? t.admin.empty : t.admin.noResults}</p>
        ) : (
          <ul className="rows">
            {visible.map((item) => {
              const id = (item as Item).id
              const index = items.indexOf(item)
              return (
                <li key={id} className={cx('row', editing && !editing.isNew && (editing.item as Item).id === id && 'is-selected')}>
                  <button
                    type="button"
                    className="row__main"
                    onClick={() => {
                      onEditStart?.()
                      setEditing({ item, isNew: false })
                    }}
                  >
                    {renderRow(item)}
                  </button>
                  {reorderable && !q && (
                    <span className="row__order">
                      <button
                        type="button"
                        className="icon-btn icon-btn--small"
                        title={t.admin.moveUp}
                        disabled={index === 0 || busy}
                        onClick={() => move(index, -1)}
                      >
                        <span aria-hidden="true">↑</span>
                        <span className="sr-only">{t.admin.moveUp}</span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--small"
                        title={t.admin.moveDown}
                        disabled={index === items.length - 1 || busy}
                        onClick={() => move(index, 1)}
                      >
                        <span aria-hidden="true">↓</span>
                        <span className="sr-only">{t.admin.moveDown}</span>
                      </button>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="collection__editor" ref={editorRef}>
        {aside}
        {!aside && editing && (
          <Panel frame="kranox" className="editor" key={editing.isNew ? 'new' : (editing.item as Item).id}>
            <div className="editor__head">
              <h2 className="editor__title">{editing.isNew ? t.admin.newItem : searchText(editing.item).split('\n')[0]}</h2>
              <button type="button" className="icon-btn" title={t.admin.close} onClick={() => setEditing(null)}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span className="sr-only">{t.admin.close}</span>
              </button>
            </div>
            <Editor
              value={editing.item}
              isNew={editing.isNew}
              onChange={(item) => setEditing({ ...editing, item })}
            />
            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}
            <div className="editor__actions">
              <Button tone="signal" onClick={() => void save()} disabled={busy}>
                {busy ? t.admin.saving : t.admin.save}
              </Button>
              <Button onClick={() => setEditing(null)}>{t.admin.cancel}</Button>
              {!editing.isNew && (
                <ConfirmButton
                  label={t.admin.delete}
                  question={t.admin.deleteConfirm}
                  yes={t.admin.deleteYes}
                  no={t.admin.cancel}
                  onConfirm={() => void remove()}
                  confirming={confirmDelete}
                  setConfirming={setConfirmDelete}
                />
              )}
            </div>
          </Panel>
        )}
      </div>
    </div>
  )
}
