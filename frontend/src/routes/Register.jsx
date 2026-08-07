import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_MODE } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Input from '../components/ui/Input'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'
import '../styles/auth.css'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail]                   = useState('')
  const [password, setPassword]             = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors]                 = useState({})
  const [serverError, setServerError]       = useState(null)
  const [isSubmitting, setIsSubmitting]     = useState(false)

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
          Creating a SeatPulse account requires a live API connection.
          Connect to the backend (<code>VITE_API_MODE=live</code>) to register.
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
    if (!email.trim())        next.email = '請輸入電子郵件地址。'
    if (!password)            next.password = '請輸入密碼。'
    if (!confirmPassword)     next.confirmPassword = '請再次輸入密碼以確認。'
    else if (password && password !== confirmPassword)
                              next.confirmPassword = '兩次輸入的密碼不一致。'
    if (Object.keys(next).length) { setErrors(next); return }
    setErrors({})
    setServerError(null)
    setIsSubmitting(true)
    try {
      const { status } = await register(email.trim(), password)
      if (status === 201) { navigate('/login'); return }
      if (status === 409)  { setServerError('此電子郵件地址已被註冊過。'); return }
      if (status === 422)  { setServerError('請確認電子郵件地址格式是否正確後再試一次。'); return }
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
          title="Create your account"
          description="Save and manage your reservations in one place."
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
              id="register-email"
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
              id="register-password"
              name="password"
              type="password"
              label="Password"
              placeholder="Choose a strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              autoComplete="new-password"
            />
            <Input
              id="register-confirm"
              name="confirmPassword"
              type="password"
              label="Confirm password"
              placeholder="Repeat your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              autoComplete="new-password"
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              style={{ width: '100%', opacity: isSubmitting ? 0.65 : 1 }}
            >
              {isSubmitting ? '建立帳號中…' : '建立帳號'}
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
          已經有帳號了嗎？{' '}
          <Link to="/login" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
            前往登入
          </Link>
        </p>
      </div>
    </div>
  )
}
