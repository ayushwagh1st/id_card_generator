import { afterEach, expect, it, vi } from 'vitest'
import { sendRegistrationEmail } from '@/lib/email'

vi.unmock('@/lib/email')
const { generateLink, send } = vi.hoisted(() => ({ generateLink: vi.fn(), send: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { admin: { generateLink } } }),
}))
vi.mock('resend', () => ({ Resend: class { emails = { send } } }))

const recipient = {
  accountId: 'test-account', email: 'head@example.test', loginId: 'head@example.test',
  loginPass: 'test-password', name: 'Test Head', role: 'Model Head',
}

afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })

it.each(['test-account', 'different-account'])('renders the appropriate login links for %s', async (userId) => {
  vi.stubEnv('RESEND_API_KEY', 'test-key')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://auth.example.test')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-server-key')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://portal.example.test')
  generateLink.mockResolvedValue({ data: { user: { id: userId }, properties: { hashed_token: 'one-time-test-hash' } }, error: null })
  send.mockResolvedValue({ data: { id: 'email-id' }, error: null })

  expect(await sendRegistrationEmail(recipient)).toBe('email-id')
  expect(generateLink).toHaveBeenCalledWith({ type: 'magiclink', email: recipient.email })
  const [message, options] = send.mock.calls[0]
  expect(message.react).toBeUndefined()
  const document = new DOMParser().parseFromString(message.html, 'text/html')
  const links = Array.from(document.querySelectorAll('a'), (link) => link.href)
  expect(options.idempotencyKey).toBe('registration-email/test-account')
  expect(links).toContain('https://portal.example.test/login')
  expect(links).toContain('https://portal.example.test/support')
  expect(document.body.textContent).toContain(recipient.loginPass)
  expect(message.text).toContain(`Temporary password: ${recipient.loginPass}`)
  expect(message.text).toContain('https://portal.example.test/login')
  expect(message.text.includes('https://portal.example.test/auth/onboarding#token_hash=one-time-test-hash')).toBe(userId === recipient.accountId)
  expect(links.some((link) => link.includes(recipient.loginPass))).toBe(false)
  expect(links.includes('https://portal.example.test/auth/onboarding#token_hash=one-time-test-hash')).toBe(userId === recipient.accountId)
})
