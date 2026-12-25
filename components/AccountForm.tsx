import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import {
  accountIssue,
  minPassword,
  maxPassword,
  suggestedDomain,
  type AccountField,
} from '@/lib/account'
import { fields, readable, type Mutate } from '@/lib/client'

type Props = { signUp: boolean; toggle: () => void; mutate: Mutate; done: () => void }
type Issues = Partial<Record<AccountField, string | undefined>>

export function AccountForm({ signUp, toggle, mutate, done }: Props) {
  const [issues, setIssues] = useState<Issues>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const [email, setEmail] = useState('')
  const [confirmed, setConfirmed] = useState('')
  const suggestion = 'email' in issues && !issues.email && email !== confirmed && suggestedDomain(email)

  function input(field: AccountField) {
    function check(value: string) {
      setIssues((prev) => ({ ...prev, [field]: accountIssue(field, value) }))
    }
    return {
      id: 'account-' + field,
      name: field,
      required: true,
      readOnly: busy,
      'aria-invalid': !!issues[field],
      'aria-describedby': field + '-feedback',
      onBlur: (e: FormEvent<HTMLInputElement>) => check(e.currentTarget.value),
      onChange: (e: FormEvent<HTMLInputElement>) => {
        const value = e.currentTarget.value
        setError('')
        if (field === 'email') {
          setEmail(value)
          setConfirmed('')
        }
        if (field in issues) check(value)
      },
    }
  }

  function feedback(field: AccountField, hint?: string) {
    return (
      <small id={field + '-feedback'} aria-live="polite">
        {issues[field] ? <span className="fieldError">{issues[field]}</span> : hint}
      </small>
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = fields(form)
    const order: AccountField[] = signUp ? ['name', 'email', 'password'] : ['email', 'password']
    const next: Issues = {}
    for (const field of order) next[field] = accountIssue(field, values[field])
    setIssues(next)
    setEmail(values.email)
    setError('')
    const first = order.find((field) => next[field])
    if (first) {
      form.querySelector<HTMLInputElement>('[name="' + first + '"]')?.focus()
      return
    }
    if (values.email !== confirmed && suggestedDomain(values.email)) {
      form.querySelector<HTMLInputElement>('[name="email"]')?.focus()
      return
    }
    setBusy(true)
    try {
      await mutate(
        signUp ? 'auth/register' : 'auth/login',
        'POST',
        values,
        signUp ? 'Account created' : 'Signed in',
      )
      done()
    } catch (e) {
      setError(readable(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack accountForm" noValidate onSubmit={submit}>
      <p>
        {signUp
          ? 'Create a student account to save places and view your timetable.'
          : 'Access your timetable and saved places.'}
      </p>
      {signUp && (
        <div>
          <label htmlFor="account-name">Full name</label>
          <input {...input('name')} autoComplete="name" />
          {feedback('name')}
        </div>
      )}
      <div>
        <label htmlFor="account-email">Email</label>
        <input
          {...input('email')}
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          aria-describedby={suggestion ? 'email-suggestion' : 'email-feedback'}
        />
        {suggestion ? (
          <div className="domainCheck" id="email-suggestion" aria-live="polite">
            <span>
              Did you mean <b>@{suggestion}</b>?
            </span>
            <div className="row wrap">
              <button
                type="button"
                className="link"
                onClick={() => {
                  setEmail(email.slice(0, email.indexOf('@') + 1) + suggestion)
                  setConfirmed('')
                }}
              >
                Use @{suggestion}
              </button>
              <button type="button" className="link" onClick={() => setConfirmed(email)}>
                Keep as typed
              </button>
            </div>
          </div>
        ) : (
          feedback('email', 'Gmail, @bennett.edu.in and other email addresses work.')
        )}
      </div>
      <div>
        <label htmlFor="account-password">Password</label>
        <div className="passwordInput">
          <input
            {...input('password')}
            type={visible ? 'text' : 'password'}
            autoComplete={signUp ? 'new-password' : 'current-password'}
            minLength={minPassword}
          />
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {feedback('password', signUp ? `Use ${minPassword}–${maxPassword} characters.` : undefined)}
      </div>
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={busy}>
        {busy ? 'Please wait…' : signUp ? 'Create account' : 'Sign in'} <ArrowRight />
      </button>
      <button type="button" className="link center" disabled={busy} onClick={toggle}>
        {signUp ? 'Already registered? Sign in' : 'New to EduTrack? Create account'}
      </button>
    </form>
  )
}
