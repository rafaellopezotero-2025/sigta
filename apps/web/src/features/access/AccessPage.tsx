import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { BrandMark } from '../../components/BrandMark'
import './access.css'

type FieldErrors = { identifier?: string; password?: string }

export function AccessPage() {
  const identifierRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: FieldErrors = {}
    if (!identifierRef.current?.value.trim()) nextErrors.identifier = 'Ingresá tu usuario o correo electrónico.'
    if (!passwordRef.current?.value) nextErrors.password = 'Ingresá tu contraseña.'
    setErrors(nextErrors)
    setNotice('')
    if (nextErrors.identifier || nextErrors.password) {
      ;(nextErrors.identifier ? identifierRef : passwordRef).current?.focus()
      return
    }

    // This preview only displays local UI states. No credentials are transmitted.
    setLoading(true)
    timerRef.current = setTimeout(() => {
      setLoading(false)
      setNotice('La conexión de acceso todavía no está habilitada.')
      timerRef.current = null
    }, 400)
  }

  function clearError(field: keyof FieldErrors) {
    setErrors((previous) => ({ ...previous, [field]: undefined }))
    setNotice('')
  }

  return (
    <div className="access-page">
      <section className="access-panel" aria-labelledby="access-title">
        <div className="access-intro">
          <div className="access-intro-mark" aria-hidden="true"><BrandMark /></div>
          <div className="access-intro-copy">
            <p className="access-kicker">Plataforma institucional</p>
            <p className="access-intro-title">SIGTA</p>
            <p className="access-intro-description">Sistema Integral de Gestión de Turnos y Atención Ambulatoria</p>
          </div>
          <div className="access-pattern" aria-hidden="true"><span /><span /><span /></div>
        </div>
        <div className="access-form-area">
          <div className="access-form-heading">
            <p className="access-kicker">Acceso a la plataforma</p>
            <h1 id="access-title">Iniciar sesión</h1>
            <p>Ingresá tus datos para continuar.</p>
          </div>
          <form onSubmit={handleSubmit} noValidate aria-busy={loading}>
            <fieldset disabled={loading} className="access-fields">
              <div className="access-field">
                <label htmlFor="access-identifier">Usuario o correo electrónico</label>
                <div className="access-input-wrap">
                  <UserRound size={19} aria-hidden="true" />
                  <input id="access-identifier" ref={identifierRef} autoComplete="username" placeholder="Ingresá tu usuario o correo" required aria-invalid={!!errors.identifier} aria-describedby={errors.identifier ? 'identifier-error' : undefined} onChange={() => clearError('identifier')} />
                </div>
                {errors.identifier && <p className="access-error" id="identifier-error" role="alert">{errors.identifier}</p>}
              </div>
              <div className="access-field">
                <label htmlFor="access-password">Contraseña</label>
                <div className="access-input-wrap">
                  <LockKeyhole size={19} aria-hidden="true" />
                  <input id="access-password" ref={passwordRef} type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Ingresá tu contraseña" required aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} onChange={() => clearError('password')} />
                  <button className="access-visibility" type="button" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
                </div>
                {errors.password && <p className="access-error" id="password-error" role="alert">{errors.password}</p>}
              </div>
              <button className="access-submit" type="submit">{loading ? 'Preparando…' : 'Ingresar'} {!loading && <ArrowRight size={18} aria-hidden="true" />}</button>
            </fieldset>
            <p className="access-notice" role="status" aria-live="polite">{notice}</p>
          </form>
        </div>
      </section>
    </div>
  )
}
