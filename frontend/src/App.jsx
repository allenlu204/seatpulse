import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { RequireAuth }  from './context/AuthContext'
import AppShell         from './components/layout/AppShell'
import Home             from './routes/Home'
import Reservation      from './routes/Reservation'
import Waitlist         from './routes/Waitlist'
import Confirmation     from './routes/Confirmation'
import About            from './routes/About'
import Future           from './routes/Future'
import Register         from './routes/Register'
import Login            from './routes/Login'
import MemberReservations from './routes/MemberReservations'
import Thanks             from './routes/Thanks'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell>
          <Routes>
            <Route path="/"             element={<Home />} />
            <Route path="/reservation"  element={<Reservation />} />
            <Route path="/waitlist"     element={<Waitlist />} />
            <Route path="/confirmation" element={<Confirmation />} />
            <Route path="/about"        element={<About />} />
            <Route path="/future"       element={<Future />} />
            <Route path="/register"     element={<Register />} />
            <Route path="/login"        element={<Login />} />
            <Route path="/thanks"       element={<Thanks />} />
            <Route
              path="/account/reservations"
              element={
                <RequireAuth>
                  <MemberReservations />
                </RequireAuth>
              }
            />
          </Routes>
        </AppShell>
      </AuthProvider>
    </BrowserRouter>
  )
}
