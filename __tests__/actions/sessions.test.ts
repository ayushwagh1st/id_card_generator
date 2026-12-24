import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getSessionsAction,
  addSessionAction,
  updateSessionAction,
  deleteSessionAction,
  getSessionEnrollmentsAction,
  enrollVolunteersAction,
  removeEnrollmentAction
} from '../../server/actions/sessions'
import { checkAuth, createClient } from '@/lib/supabase/server'
import { adminClient } from '@/lib/offline/server'

vi.mock('@/lib/offline/server', () => ({ adminClient: vi.fn() }))

describe('Session Actions', () => {
  let mockSupabase: any

  beforeEach(async () => {
    vi.clearAllMocks()
    mockSupabase = await createClient()
  })

  it('should get sessions', async () => {
    mockSupabase.select.mockReturnThis()
    mockSupabase.order.mockReturnThis()
    mockSupabase.range.mockResolvedValueOnce({ data: [{ id: '1' }], count: 1, error: null })

    const result = await getSessionsAction()
    expect(result.data).toBeDefined()
  })

  it('should add session', async () => {
    mockSupabase.insert.mockReturnThis()
    mockSupabase.select.mockReturnThis()
    mockSupabase.single.mockResolvedValueOnce({ data: { id: '1' }, error: null })

    const result = await addSessionAction({ name: 'Morning Session', date: '2026-11-14', start_time: '09:00', end_time: '10:00' })
    expect(result.success).toBe(true)
  })

  it('should update session', async () => {
    mockSupabase.update.mockReturnThis()
    mockSupabase.eq.mockResolvedValueOnce({ error: null })

    const result = await updateSessionAction('1', { title: 'Updated Session' })
    expect(result.success).toBe(true)
  })

  it('should delete session', async () => {
    mockSupabase.select.mockReturnThis()
    mockSupabase.eq.mockReturnThis()
    mockSupabase.single.mockResolvedValueOnce({ data: { title: 'Session' } })
    
    mockSupabase.delete.mockReturnThis()
    mockSupabase.eq.mockReturnThis()

    const result = await deleteSessionAction('1')
    expect(result.success).toBe(true)
  })

  it('should get session enrollments', async () => {
    mockSupabase.select.mockReturnThis()
    mockSupabase.eq.mockResolvedValueOnce({ data: [{ id: '1' }], error: null })

    const result = await getSessionEnrollmentsAction('1')
    expect(result.data).toBeDefined()
  })

  it('gives lecturers the existing enrollment projection without selecting private registration fields', async () => {
    vi.mocked(checkAuth).mockResolvedValueOnce({ user: { app_metadata: { role: 'LECTURER' } } })
    vi.mocked(adminClient).mockReturnValueOnce(mockSupabase)
    mockSupabase.eq.mockResolvedValueOnce({ data: [], error: null })

    await expect(getSessionEnrollmentsAction('1')).resolves.toEqual({ data: [] })
    expect(adminClient).toHaveBeenCalledOnce()
    expect(mockSupabase.select).toHaveBeenCalledWith(expect.stringContaining('volunteer:volunteer_id ( id, snk_id, full_name, mobile_number, photo_url )'))
    expect(mockSupabase.eq).toHaveBeenCalledWith('session_id', '1')
  })

  it('denies enrollment access to a signed-in user without a staff role', async () => {
    vi.mocked(checkAuth).mockResolvedValueOnce({ user: { app_metadata: {}, user_metadata: { role: 'LECTURER' } } })
    await expect(getSessionEnrollmentsAction('1')).rejects.toThrow('Unauthorized')
    expect(adminClient).not.toHaveBeenCalled()
    expect(mockSupabase.from).not.toHaveBeenCalled()
  })

  it('should enroll volunteers', async () => {
    mockSupabase.insert.mockResolvedValueOnce({ error: null })

    const result = await enrollVolunteersAction('1', ['v1', 'v2'])
    expect(result.success).toBe(true)
  })

  it('should remove enrollment', async () => {
    mockSupabase.select.mockReturnThis()
    mockSupabase.eq.mockReturnThis()
    mockSupabase.single.mockResolvedValueOnce({ data: { id: '1', volunteers: { full_name: 'V1' } } })

    mockSupabase.delete.mockReturnThis()
    mockSupabase.eq.mockReturnThis()

    const result = await removeEnrollmentAction('1')
    expect(result.success).toBe(true)
  })
})
