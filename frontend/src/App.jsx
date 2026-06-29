import { BrowserRouter, Routes, Route } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import Home         from './routes/Home'
import Reservation  from './routes/Reservation'
import Waitlist     from './routes/Waitlist'
import Confirmation from './routes/Confirmation'
import About        from './routes/About'
import Future       from './routes/Future'

export default function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/"             element={<Home />} />
          <Route path="/reservation"  element={<Reservation />} />
          <Route path="/waitlist"     element={<Waitlist />} />
          <Route path="/confirmation" element={<Confirmation />} />
          <Route path="/about"        element={<About />} />
          <Route path="/future"       element={<Future />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  )
}
