import { useT } from '../i18n'
import { Link } from '../lib/router'
import { Button } from '../ui/Button'
import { Heading, Lead } from '../ui/Heading'

export function NotFound() {
  const t = useT()
  return (
    <div className="container page page--narrow">
      <Heading level={1}>{t.notFound.title}</Heading>
      <Lead>{t.notFound.body}</Lead>
      <Button tone="signal" to="/">
        {t.notFound.home}
      </Button>
      <nav className="lost-links" aria-label={t.notFound.linksTitle}>
        <h2 className="lost-links__title">{t.notFound.linksTitle}</h2>
        <ul>
          <li>
            <Link to="/academy">{t.notFound.academy}</Link>
          </li>
          <li>
            <Link to="/forum">{t.notFound.forum}</Link>
          </li>
          <li>
            <Link to="/privacy">{t.notFound.privacy}</Link>
          </li>
        </ul>
      </nav>
    </div>
  )
}
