import { useMemo, useRef, useState } from 'react'
import { Animated, Animator, cx, useBleeps } from '@arwes/react'

import type { SoundName } from '../config/sounds'
import { bannerStyle, backgroundUrl } from '../config/banners'
import { useContent } from '../content/store'
import { type Content, MOODS, pick } from '../content/types'
import { forumApi } from '../features/forum/api'
import { useLoad } from '../features/forum/hooks'
import { useI18n, useT } from '../i18n'
import { Link } from '../lib/router'
import { timeAgo } from '../lib/time'
import { Button } from '../ui/Button'
import { GameImage } from '../ui/GameImage'
import { Heading } from '../ui/Heading'
import { Oscilloscope } from '../ui/Oscilloscope'
import { Panel } from '../ui/Panel'
import { BayIcon } from './BayIcon'
import { VoiceWindow } from './VoiceWindow'

export function Home() {
  const t = useT()
  const { locale } = useI18n()
  // The station shell only renders pages once content has loaded.
  const content = useContent() as Content
  const { site, crew, services, games, trivia } = content
  const { data: forum, error: forumError } = useLoad(
    () =>
      // The bays wait for this, so a slow or unreachable forum server gets four seconds at most.
      Promise.race([
        Promise.all([forumApi.threads(undefined, 3), forumApi.threadCount()]).then(([latest, count]) => ({ latest, count })),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 4000))
      ]),
    'home'
  )
  // If the forum server can't be reached, the bays still open; the forum bay just has no threads.
  const data = forum ?? (forumError ? { latest: [], count: 0 } : undefined)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const voiceLevel = useRef<number | null>(null)
  const holdSeconds = Math.min(10, Math.max(1, site.holdSeconds ?? 3))

  return (
    <>
      <section className="hero container" aria-labelledby="hero-title">
        <Heading level={1} id="hero-title" className="hero__title">
          HasarMedya
        </Heading>
        <div className="hero__scope">
          <Oscilloscope
            src={site.introAudio || null}
            level={voiceLevel}
            holdMs={holdSeconds * 1000}
            onHold={() => setVoiceOpen(true)}
            holdDisabled={voiceOpen}
          />
          <VoiceWindow open={voiceOpen} onClose={() => setVoiceOpen(false)} level={voiceLevel} />
        </div>
        <Animator>
          <Animated className="hero__copy" animated={['fade']}>
            <p className="hero__lead">{t.home.lead}</p>
            <div className="hero__actions">
              <Button tone="signal" to="/forum">
                {t.home.joinForum}
              </Button>
              <Button to="/wizard">{t.home.findGame}</Button>
              <Button to="/works">{t.works.open}</Button>
            </div>
          </Animated>
        </Animator>
      </section>

      <section className="container section" aria-labelledby="workshop">
        <div className="section__head">
          <Heading id="workshop">{t.home.workshop}</Heading>
          <p className="section__intro">
            <span className="for-hover">{t.home.workshopIntro}</span>
            <span className="for-touch">{t.home.workshopIntroTouch}</span>
          </p>
        </div>
        {/* Drawn straight away; the forum bay fills in when its data arrives (the frames redraw at their final size). */}
        <div className="bays">
          <Panel as="article" frame="kranox" interactive className="bay">
            <div className="bay__head">
              <BayIcon kind="wizard" />
              <p className="bay__stat">{t.home.bays.wizard.stat(games.length)}</p>
            </div>
            <h3 className="bay__title">{t.home.bays.wizard.title}</h3>
            <p className="bay__body">{t.home.bays.wizard.body}</p>
            <div className="bay__more">
              <div className="bay__more-inner">
                <ul className="cover-strip" aria-hidden="true">
                  {games.slice(0, 3).map((g) => (
                    <li key={g.id}>
                      <GameImage game={g} noFeed={t.cover.noFeed} titleOverlay={false} eager />
                    </li>
                  ))}
                </ul>
                <p className="bay__label">{t.home.bays.wizard.moods}</p>
                <ul className="chips">
                  {MOODS.map((m) => (
                    <li key={m} className="chip">
                      {t.wizard.moods[m]}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="bay__cta">
              <Button to="/wizard" size="small">
                {t.home.bays.wizard.cta}
              </Button>
            </div>
          </Panel>

          <Panel as="article" frame="kranox" interactive className="bay">
            <div className="bay__head">
              <BayIcon kind="forum" />
              <p className="bay__stat">{data ? t.home.bays.forum.stat(data.count) : '…'}</p>
            </div>
            <h3 className="bay__title">{t.home.bays.forum.title}</h3>
            <p className="bay__body">{t.home.bays.forum.body}</p>
            <div className="bay__more">
              <div className="bay__more-inner">
                <p className="bay__label">{t.home.bays.forum.latest}</p>
                <ul className="bay__threads">
                  {(data?.latest ?? []).map((th) => (
                    <li key={th.id}>
                      <Link to={`/forum/thread/${th.id}`}>{th.title}</Link>
                      <span className="meta">
                        {th.author.displayName ?? th.author.username}, {timeAgo(th.lastActivityAt, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="bay__cta">
              <Button to="/forum" size="small">
                {t.home.bays.forum.cta}
              </Button>
            </div>
          </Panel>

          <Panel as="article" frame="kranox" interactive className="bay">
            <div className="bay__head">
              <BayIcon kind="trivia" />
              <p className="bay__stat">{t.home.bays.trivia.stat(trivia.length)}</p>
            </div>
            <h3 className="bay__title">{t.home.bays.trivia.title}</h3>
            <p className="bay__body">{t.home.bays.trivia.body}</p>
            <div className="bay__more">
              <div className="bay__more-inner">
                {trivia.length > 0 && <DailyQuestion bank={trivia} />}
              </div>
            </div>
            <div className="bay__cta">
              <Button to="/trivia" size="small">
                {t.home.bays.trivia.cta}
              </Button>
            </div>
          </Panel>
        </div>
      </section>

      <section className="container section" aria-labelledby="crew">
        <div className="section__head">
          <Heading id="crew">{site.crewName || t.home.crew}</Heading>
          <p className="section__intro">
            {t.home.crewIntro} <Link to="/works">{t.works.seeAll}</Link>
          </p>
        </div>
        <ul className="bays bays--crew">
          {crew.map((c) => (
            <Panel
              as="li"
              frame="corners"
              interactive
              key={c.id}
              className={cx('bay bay--crew', backgroundUrl(c.background) && 'has-banner')}
              style={bannerStyle(c.background)}
            >
              <p className="bay__title">{c.name}</p>
              <p className="crew-role">{pick(c.role, locale)}</p>
              <div className="bay__more">
                <div className="bay__more-inner">
                  <dl className="facts">
                    {c.voice && (
                      <div>
                        <dt>{t.home.voice}</dt>
                        <dd>{pick(c.voice, locale)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>{t.home.fields}</dt>
                      <dd>{pick(c.fields, locale)}</dd>
                    </div>
                  </dl>
                  {c.demo && <audio className="crew-demo" controls preload="none" src={c.demo} />}
                </div>
              </div>
            </Panel>
          ))}
        </ul>
      </section>

      <section className="container section section--split" aria-labelledby="services">
        <div className="section__head">
          <Heading id="services">{t.home.services}</Heading>
          <p className="section__intro">
            {t.home.servicesIntro} <a href={`mailto:${site.contactEmail}`}>{t.home.writeUs}</a>.
          </p>
        </div>
        <Panel frame="nefrex">
          <dl className="services">
            {services.map((s) => (
              <div key={s.id} className="services__row">
                <dt>{pick(s.name, locale)}</dt>
                <dd>{pick(s.description, locale)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </section>

      <section className="container section" aria-labelledby="academy">
        <Panel frame="corners" tone="amber" className="academy">
          <h2 id="academy" className="academy__title">
            {t.home.academyTitle}
          </h2>
          <p>{t.home.academyBody}</p>
          <div className="academy__actions">
            <Button size="small" tone="signal" to="/academy">
              {t.home.academyOpen}
            </Button>
            <Button size="small" to="/academy/apply">
              {t.home.academyCta}
            </Button>
          </div>
        </Panel>
      </section>
    </>
  )
}

/** One question a day, answerable right in the Trivia bay. */
function DailyQuestion({ bank }: { bank: Content['trivia'] }) {
  const t = useT()
  const { locale } = useI18n()
  const bleeps = useBleeps<SoundName>()
  const q = useMemo(() => {
    const day = Math.floor(Date.now() / 86_400_000)
    const question = bank[day % bank.length]
    // Shuffle with a day-based seed so the order stays put all day.
    let seed = day || 1
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    // Shuffle indexes, so the right answer (index 0) can be told apart in any language.
    const order = [0, 1, 2, 3]
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    return { ...question, order }
  }, [bank])
  const [picked, setPicked] = useState<number | null>(null)
  const right = 0

  return (
    <div className="daily">
      <p className="bay__label">{t.home.bays.trivia.daily}</p>
      <p className="daily__question" id="daily-question">
        {pick(q.question, locale)}
      </p>
      <div className="daily__options" role="group" aria-labelledby="daily-question">
        {q.order.map((o) => (
          <button
            key={o}
            type="button"
            className={cx(
              'option option--compact',
              picked !== null && o === right && 'is-right',
              picked === o && o !== right && 'is-wrong'
            )}
            disabled={picked !== null}
            onClick={() => {
              setPicked(o)
              ;(o === right ? bleeps.info : bleeps.error)?.play()
            }}
          >
            {pick(q.options[o], locale)}
          </button>
        ))}
      </div>
      {picked !== null && (
        <p className="daily__result" role="status">
          {picked === right ? t.home.bays.trivia.right : t.home.bays.trivia.answer(pick(q.options[right], locale))}{' '}
          {pick(q.explanation, locale)}
        </p>
      )}
    </div>
  )
}
