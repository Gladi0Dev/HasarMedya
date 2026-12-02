import { useContent } from '../content/store'
import { useT } from '../i18n'
import { Heading, Lead } from '../ui/Heading'
import '../styles/system.css'

/** What the site stores and sends, in plain words. The text lives in the `privacy` messages. */
export function Privacy() {
  const t = useT()
  const email = useContent()?.site.contactEmail
  const p = t.privacy

  const mail = (label: string) =>
    email ? (
      <p className="privacy__mail">
        {label}: <a href={`mailto:${email}`}>{email}</a>
      </p>
    ) : null

  return (
    <div className="container page page--narrow privacy">
      <Heading level={1}>{p.title}</Heading>
      <p className="privacy__updated">
        {p.updated}: <time dateTime={p.updatedDate}>{p.updatedDate}</time>
      </p>
      <Lead>{p.lead}</Lead>

      {p.sections.map((s) => (
        <section key={s.id} className="privacy__section" aria-labelledby={`privacy-${s.id}`}>
          <h2 id={`privacy-${s.id}`} className="privacy__title">
            {s.title}
          </h2>
          {s.body.map((text) => (
            <p key={text}>{text}</p>
          ))}
          {s.items && (
            <ul className="privacy__list">
              {s.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {s.rows && (
            <dl className="privacy__rows">
              {s.rows.map(([key, what]) => (
                <div key={key} className="privacy__row">
                  <dt>
                    <code>{key}</code>
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          )}
          {s.body2?.map((text) => <p key={text}>{text}</p>)}
          {s.mail && mail(s.mail)}
        </section>
      ))}

      {mail(p.contactLead)}
    </div>
  )
}
