import { useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import WixHomeHeader from '../home/WixHomeHeader'
import WixHomeFooter from '../home/WixHomeFooter'

export default function AppShell({ children }) {
  const location = useLocation()
  const isHome = location.pathname === '/'

  return (
    <>
      {isHome ? <WixHomeHeader /> : <Header />}
      <main style={{ flex: 1, overflowX: 'hidden' }}>
        {children}
      </main>
      {isHome ? <WixHomeFooter /> : <Footer />}
    </>
  )
}
