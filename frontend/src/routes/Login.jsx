import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_MODE } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Input from '../components/ui/Input'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'
import '../styles/auth.css'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail]           = useState('')
  const [password, setPassword]     = useState('')
  const [errors, setErrors]         = useState({})
  const [serverError, setServerError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (API_MODE !== 'live') {
    return (
      <div
        style={{
          maxWidth: 'var(--form-max-width)',
          marginInline: 'auto',
          padding: 'var(--space-16) var(--page-padding-sm)',
          fontFamily: 'var(--font-ui)',
          textAlign: 'center',
        }}
      >
        <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
          Sign-in requires a live API connection.
          Connect to the backend (<code>VITE_API_MODE=live</code>) to access your account.
        </p>
        <p style={{ marginTop: 'var(--space-4)' }}>
          <Link to="/" style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: 'var(--text-sm)' }}>
            Return home
          </Link>
        </p>
      </div>
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const next = {}
    if (!email.trim()) next.email = '請輸入電子郵件地址。'
    if (!password)     next.password = '請輸入密碼。'
    if (Object.keys(next).length) { setErrors(next); return }
    setErrors({})
    setServerError(null)
    setIsSubmitting(true)
    try {
      const result = await login(email.trim(), password)
      if (result.ok) { navigate('/'); return }
      if (result.status === 401 || result.status === 422) {
        setServerError('電子郵件或密碼不正確，請再試一次。')
        return
      }
      setServerError('發生錯誤，請再試一次。')
    } catch {
      setServerError('連線發生問題，請確認網路連線後再試一次。')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      style={{
        background: 'var(--color-bg-muted)',
        minHeight: '70vh',
        paddingTop: 'var(--space-16)',
        paddingBottom: 'var(--space-16)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 'var(--form-max-width)',
          marginInline: 'auto',
          padding: '0 var(--page-padding-sm)',
        }}
      >
        <SectionHeader
          eyebrow="Membership"
          title="Sign in to SeatPulse"
          description="Access your reservations and manage your account."
          style={{ marginBottom: 'var(--space-8)' }}
        />

        {serverError && (
          <div
            className="auth-error"
            style={{
              background: '#fef2f2',
              border: '1px solid #fca5a5',
              borderRadius: 'var(--radius-md)',
              padding: 'var(--space-3) var(--space-4)',
              marginBottom: 'var(--space-6)',
              fontFamily: 'var(--font-ui)',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-danger)',
            }}
          >
            {serverError}
          </div>
        )}

        <Card>
          <form
            onSubmit={handleSubmit}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}
          >
            <Input
              id="login-email"
              name="email"
              type="email"
              label="Email address"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              autoComplete="email"
            />
            <Input
              id="login-password"
              name="password"
              type="password"
              label="Password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="current-password"
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              style={{ width: '100%', opacity: isSubmitting ? 0.65 : 1 }}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </Card>

        <p
          className="auth-guidance"
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--text-sm)',
            color: 'var(--color-text-secondary)',
            textAlign: 'center',
            marginTop: 'var(--space-6)',
          }}
        >
          還沒有帳號嗎？{' '}
          <Link to="/register" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
            建立新帳號
          </Link>
        </p>
      </div>
    </div>
  )
}
