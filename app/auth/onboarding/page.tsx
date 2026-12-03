'use client'

import { useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { PublicShell } from '@/components/public/PublicShell'
import { openOfflineSession } from '@/lib/offline/session'
import { createClient } from '@/lib/supabase/client'
import styles from '@/app/public.module.css'

export default function OnboardingSignInPage() {
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function confirmSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const token = new URLSearchParams(window.location.hash.slice(1)).get('token_hash')
    if (!token) {
      setMessage('This sign-in link is incomplete. Use the ID and password from your email.')
      return
    }

    submitting.current = true
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await createClient().auth.verifyOtp({ token_hash: token, type: 'email' })
      if (error || !data.session || !data.user) {
        setMessage('We couldn’t sign you in with this link. Try again or use the ID and password from your email.')
        return
      }

      openOfflineSession(data.user.id)
      window.location.replace('/login')
    } catch {
      setMessage('We couldn’t connect to the portal. Try again or sign in with your ID and password.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <PublicShell>
      <main id="main-content" tabIndex={-1} className={`${styles.container} ${styles.supportMain}`}>
        <section className={styles.loginFormSection} aria-labelledby="onboarding-title">
          <h1 id="onboarding-title" className={styles.loginTitle}>Confirm your sign-in.</h1>
          <p className={styles.loginDescription}>Continue to open your Bal Pradarshani workspace.</p>
          <form onSubmit={confirmSignIn} className={styles.loginForm} aria-busy={busy}>
            <button type="submit" className={styles.primaryButton} disabled={busy}>
              {busy ? 'Signing you in…' : 'Sign in to the portal'}
            </button>
          </form>
          {message && <p role="alert" className={styles.formError}>{message}</p>}
          <div className={styles.loginHelp}>
            <Link href="/login" className={styles.textLink}>Sign in with your ID and password</Link>
          </div>
        </section>
      </main>
    </PublicShell>
  )
}
