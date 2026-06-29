import Header from './Header'
import Footer from './Footer'

export default function AppShell({ children }) {
  return (
    <>
      <Header />
      <main style={{ flex: 1, overflowX: 'hidden' }}>
        {children}
      </main>
      <Footer />
    </>
  )
}
