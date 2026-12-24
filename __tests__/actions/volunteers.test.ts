import { describe, it, expect, vi, beforeEach } from 'vitest'
import { 
  getVolunteersAction, 
  addVolunteerAction, 
  updateVolunteerAction, 
  deleteVolunteerAction,
  bulkDeleteVolunteersAction,
  bulkApproveVolunteersAction,
  bulkImportVolunteersAction
} from '../../server/actions/volunteers'
import { createClient } from '@/lib/supabase/server'
import { createVolunteerAction as createHeadVolunteerAction } from '@/app/head/volunteers/actions.server'

const volunteer = { full_name: 'John Doe', mobile_number: '9876543210' }

describe('Volunteer Actions', () => {
  let mockSupabase: any

  beforeEach(async () => {
    vi.clearAllMocks()
    mockSupabase = await createClient()
  })

  it('should get volunteers', async () => {
    mockSupabase.select.mockReturnThis()
    mockSupabase.order.mockReturnThis()
    mockSupabase.range.mockResolvedValueOnce({ data: [{ id: '1' }], count: 1, error: null })

    const result = await getVolunteersAction(1, 20)
    expect(result.data).toBeDefined()
    expect(result.count).toBe(1)
  })

  it('should add volunteer', async () => {
    mockSupabase.insert.mockReturnThis()
    mockSupabase.select.mockReturnThis()
    mockSupabase.single.mockResolvedValueOnce({ data: { id: '1' }, error: null })

    const result = await addVolunteerAction({
      ...volunteer,
      date_of_birth: '2000-02-29',
      languages_spoken: ['Hindi', 'English', 'Hindi'],
    })
    expect(result.success).toBe(true)
    expect(result.data).toBeDefined()
    expect(mockSupabase.insert).toHaveBeenCalledWith([expect.objectContaining({
      date_of_birth: '2000-02-29',
      languages_spoken: ['Hindi', 'English'],
    })])
  })

  it.each([
    {},
    { date_of_birth: '2001-02-29' },
    { date_of_birth: '9999-12-31' },
    { date_of_birth: '2000-02-29', languages_spoken: ['Unsupported'] },
  ])('rejects invalid registration details before writing %j', async details => {
    const result = await addVolunteerAction({ ...volunteer, ...details })
    expect(result.error).toBeDefined()
    expect(mockSupabase.insert).not.toHaveBeenCalled()
  })

  it('saves birth date and spoken languages through model head registration', async () => {
    mockSupabase.insert.mockReturnThis()
    mockSupabase.select.mockReturnThis()
    mockSupabase.single.mockResolvedValueOnce({ data: { id: '1' }, error: null })

    await createHeadVolunteerAction({ ...volunteer, date_of_birth: '2000-02-29', languages_spoken: ['Marathi', 'English'] })
    expect(mockSupabase.insert).toHaveBeenCalledWith(expect.objectContaining({
      date_of_birth: '2000-02-29',
      languages_spoken: ['Marathi', 'English'],
      status: 'Pending',
    }))
  })

  it('should update volunteer', async () => {
    mockSupabase.update.mockReturnThis()
    mockSupabase.eq.mockResolvedValueOnce({ error: null })

    const result = await updateVolunteerAction('1', { full_name: 'Jane Doe' })
    expect(result.success).toBe(true)
    expect(mockSupabase.update).toHaveBeenCalledWith({ full_name: 'Jane Doe' })
  })

  it('should delete volunteer', async () => {
    mockSupabase.delete.mockReturnThis()
    mockSupabase.eq.mockReturnThis()
    mockSupabase.select.mockReturnThis()
    mockSupabase.single.mockResolvedValueOnce({ data: { full_name: 'John' }, error: null })

    const result = await deleteVolunteerAction('1')
    expect(result.success).toBe(true)
  })

  it('should bulk delete volunteers', async () => {
    mockSupabase.delete.mockReturnThis()
    mockSupabase.in.mockResolvedValueOnce({ error: null })

    const result = await bulkDeleteVolunteersAction(['1', '2'])
    expect(result.success).toBe(true)
  })

  it('should bulk approve volunteers', async () => {
    mockSupabase.update.mockReturnThis()
    mockSupabase.in.mockResolvedValueOnce({ error: null })

    const result = await bulkApproveVolunteersAction(['1', '2'])
    expect(result.success).toBe(true)
  })

  it('should bulk import volunteers', async () => {
    mockSupabase.insert.mockResolvedValueOnce({ error: null })

    const result = await bulkImportVolunteersAction([
      { ...volunteer, age: 25 },
      { ...volunteer, date_of_birth: '2000-02-29', languages_spoken: ['Hindi', 'Marathi'] },
    ])
    expect(result.success).toBe(true)
    expect(result.count).toBe(2)
    expect(mockSupabase.insert).toHaveBeenCalledWith([
      expect.objectContaining({ age: 25 }),
      expect.objectContaining({ date_of_birth: '2000-02-29', languages_spoken: ['Hindi', 'Marathi'] }),
    ])
  })
})
