import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CSVUpload } from '@/components/volunteers/CSVUpload'

const { adminImport } = vi.hoisted(() => ({ adminImport: vi.fn() }))
vi.mock('@/server/actions/volunteers', () => ({ bulkImportVolunteersAction: adminImport }))
vi.mock('@/app/admin/models/actions.server', () => ({ getModelsDataAction: vi.fn() }))

afterEach(cleanup)

it('imports model head CSV rows once through the model head action with validated registration details', async () => {
  const id = 'd5fdba18-fb16-4520-b4f7-30347cc36ce5'
  const importVolunteers = vi.fn().mockResolvedValue({ count: 1 })
  const onUploadSuccess = vi.fn()
  const csv = [
    'Full Name,Mobile Number,Date of Birth,Languages Spoken,Model Name',
    'Test Volunteer,9876543210,2000-02-29,Hindi; English,Main Stage',
    'Invalid Date,9876543211,2001-02-29,Marathi,Main Stage',
    'Outside Model,9876543212,2000-02-29,Hindi,Other Stage',
  ].join('\n')
  const file = new File([csv], 'volunteers.csv', { type: 'text/csv' })
  Object.defineProperty(file, 'text', { value: async () => csv })

  render(<CSVUpload supervisedModels={[{ id, name: 'Main Stage' }]} importVolunteers={importVolunteers} onUploadSuccess={onUploadSuccess} />)
  fireEvent.change(screen.getByLabelText('Upload volunteer CSV file'), { target: { files: [file] } })
  fireEvent.click(screen.getByRole('button', { name: 'Parse & Validate Dataset' }))

  expect(await screen.findByText('2 Invalid Records')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import 1 Records' }))

  await waitFor(() => expect(onUploadSuccess).toHaveBeenCalledOnce())
  expect(adminImport).not.toHaveBeenCalled()
  expect(importVolunteers).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({
    date_of_birth: '2000-02-29',
    languages_spoken: ['Hindi', 'English'],
    model_id: id,
    status: 'Pending',
  })])
})
