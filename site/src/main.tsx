import { createRoot } from 'react-dom/client'

import { App } from './App'
import { readAuthRedirect } from './features/backend/auth'
import './styles/global.css'
import './styles/banners.css'

// Read (and clear) a failed sign-in from the URL before the router sees it.
const redirect = readAuthRedirect()

// Arwes does not work with React StrictMode, so <StrictMode> is not used.
createRoot(document.getElementById('root')!).render(<App redirect={redirect} />)
