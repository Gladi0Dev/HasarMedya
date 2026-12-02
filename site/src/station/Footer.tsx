import { site } from '../config/site'
import { useContent } from '../content/store'
import { useT } from '../i18n'
import { Link } from '../lib/router'

export function Footer() {
  const t = useT()
  const content = useContent()
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>
          © {new Date().getFullYear()} {site.name}
          <span className="footer__version">v{site.version}</span>
        </p>
        <ul>
          {content?.site.contactEmail && (
            <li>
              <a href={`mailto:${content.site.contactEmail}`}>{t.footer.contact}</a>
            </li>
          )}
          <li>
            <a href={site.rawgUrl} target="_blank" rel="noreferrer">
              {t.footer.games}
            </a>
          </li>
          <li>
            <a href="https://arwes.dev" target="_blank" rel="noreferrer">
              {t.footer.ui}
            </a>
          </li>
          <li>
            <Link to="/privacy">{t.privacy.title}</Link>
          </li>
          <li>
            <Link to="/admin">{t.footer.admin}</Link>
          </li>
        </ul>
      </div>
    </footer>
  )
}
