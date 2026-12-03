import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import OnboardingSignInPage from '@/app/auth/onboarding/page'

const { verifyOtp } = vi.hoisted(() => ({ verifyOtp: vi.fn() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { verifyOtp } }) }))

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  verifyOtp.mockReset()
})

it('waits for confirmation and offers password sign-in when the link is rejected', async () => {
  window.history.replaceState(null, '', '/auth/onboarding#token_hash=test-hash')
  verifyOtp.mockResolvedValue({ data: { session: null, user: null }, error: { code: 'otp_expired' } })
  render(<OnboardingSignInPage />)

  expect(verifyOtp).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Sign in to the portal' }))
  expect(verifyOtp).toHaveBeenCalledExactlyOnceWith({ token_hash: 'test-hash', type: 'email' })
  expect(await screen.findByRole('alert')).toHaveTextContent('use the ID and password from your email')
  expect(screen.getByRole('link', { name: 'Sign in with your ID and password' })).toHaveAttribute('href', '/login')
})

it('offers password sign-in when the link has no token', async () => {
  render(<OnboardingSignInPage />)
  fireEvent.click(screen.getByRole('button', { name: 'Sign in to the portal' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('This sign-in link is incomplete')
  expect(verifyOtp).not.toHaveBeenCalled()
})
