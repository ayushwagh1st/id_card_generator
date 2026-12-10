import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PrintCenter from '@/app/admin/print/page'
import { buildPrintSheets, SHEETS_PER_BATCH, type PrintVolunteer } from '@/app/admin/print/_components/print-layout'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), assets: vi.fn(), error: vi.fn() }))
vi.mock('@/app/admin/print/actions.server', () => ({ getPrintVolunteersAction: mocks.fetch }))
vi.mock('@/app/admin/print/_components/print-assets', async importOriginal => ({ ...await importOriginal<object>(), waitForPrintAssets: mocks.assets }))
vi.mock('sonner', () => ({ toast: { error: mocks.error } }))

const volunteers: PrintVolunteer[] = Array.from({ length: 10 }, (_, index) => ({
  id: `print-test-${index + 1}`, name: `Test ${index + 1}`, mobile: `000000000${index}`,
  model: 'Test model', role: 'Volunteer', emergencyContact: 'Test contact',
}))

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('Print sheet ordering', () => {
  it.each(['front', 'back', 'duplex'] as const)('does not create empty sheets in %s mode', mode => {
    expect(buildPrintSheets([], mode)).toEqual([])
  })

  it('pads and mirrors partial rows so the back matches a long-edge flip', () => {
    const input = volunteers.slice(0, 5)
    const sheets = buildPrintSheets(input, 'duplex')
    expect(sheets).toHaveLength(2)
    expect(sheets[0].data.map(v => v?.id ?? null)).toEqual(['print-test-1', 'print-test-2', 'print-test-3', 'print-test-4', 'print-test-5', null, null, null, null])
    expect(sheets[1].data.map(v => v?.id ?? null)).toEqual(['print-test-3', 'print-test-2', 'print-test-1', null, 'print-test-5', 'print-test-4', null, null, null])
    expect(input).toEqual(volunteers.slice(0, 5))
  })

  it('places a tenth card on a second sheet with its back in the reflected slot', () => {
    const sheets = buildPrintSheets(volunteers, 'duplex')
    expect(sheets.map(s => [s.pageNum, s.type])).toEqual([[1, 'front'], [1, 'back'], [2, 'front'], [2, 'back']])
    expect(sheets[2].data[0]?.id).toBe('print-test-10')
    expect(sheets[3].data[2]?.id).toBe('print-test-10')
    expect(sheets.every(s => s.data.length === 9)).toBe(true)
  })

  it('keeps duplex pairs together at the batch boundary', () => {
    const records = Array.from({ length: 91 }, (_, index) => ({ ...volunteers[0], id: `test-${index}` }))
    const sheets = buildPrintSheets(records, 'duplex')
    expect(sheets.slice(0, SHEETS_PER_BATCH).at(-1)).toMatchObject({ type: 'back', pageNum: 10 })
    expect(sheets.slice(SHEETS_PER_BATCH).map(s => s.type)).toEqual(['front', 'back'])
  })
})

describe('Print preparation', () => {
  beforeEach(() => {
    mocks.fetch.mockReset().mockResolvedValue({ volunteers: volunteers.slice(0, 5), isFiltered: false })
    mocks.assets.mockReset().mockResolvedValue(undefined)
    mocks.error.mockReset()
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    vi.spyOn(window, 'print').mockImplementation(() => {})
  })

  it('waits for photos, prevents repeat clicks, and sends only IDs to the separate document', async () => {
    let ready!: () => void
    mocks.assets.mockReturnValue(new Promise<void>(resolve => { ready = resolve }))
    render(<PrintCenter />)
    const button = await screen.findByRole('button', { name: 'Print Batch' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    fireEvent.click(button)
    expect(mocks.assets).toHaveBeenCalledOnce()
    expect(window.print).not.toHaveBeenCalled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('group', { name: 'Print configuration' })).toBeDisabled()
    const root = document.querySelector('.id-print-root')!
    expect(root.parentElement).toBe(document.body)
    expect(root.querySelectorAll('.print-artifact')).toHaveLength(10)
    expect(root.querySelector('button')).toBeNull()
    expect(root.querySelector('.id-print-caption')).toBeNull()
    expect(root).not.toHaveTextContent('Print settings')
    await act(async () => ready())
    expect(window.print).toHaveBeenCalledOnce()
    expect(button).toBeEnabled()
  })

  it('prints a single card without changing the roster, then restores the batch after closing print', async () => {
    render(<PrintCenter />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Print Batch' })).toBeEnabled())
    fireEvent.click(screen.getAllByRole('button', { name: 'Print Single Card' })[1])
    await waitFor(() => expect(window.print).toHaveBeenCalledOnce())
    const root = document.querySelector('.id-print-root')!
    expect(root.querySelectorAll('.print-artifact')).toHaveLength(2)
    expect(root.querySelectorAll('[data-volunteer-id="print-test-2"]')).toHaveLength(2)
    expect(document.querySelectorAll('.id-print-preview .print-artifact')).toHaveLength(10)
    fireEvent(window, new Event('afterprint'))
    expect(root.querySelectorAll('.print-artifact')).toHaveLength(10)
    expect(mocks.fetch).toHaveBeenCalledOnce()
  })

  it('reports asset failures and allows retry without opening an incomplete print', async () => {
    mocks.assets.mockRejectedValueOnce(new Error('Photo unavailable'))
    render(<PrintCenter />)
    const button = screen.getByRole('button', { name: 'Print Batch' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Could not prepare the IDs', { description: 'Photo unavailable' }))
    expect(window.print).not.toHaveBeenCalled()
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(window.print).toHaveBeenCalledOnce())
  })

  it('does not open print if the user leaves while photos are preparing', async () => {
    let ready!: () => void
    mocks.assets.mockReturnValue(new Promise<void>(resolve => { ready = resolve }))
    const view = render(<PrintCenter />)
    const button = screen.getByRole('button', { name: 'Print Batch' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    view.unmount()
    await act(async () => ready())
    expect(window.print).not.toHaveBeenCalled()
  })

  it('removes stale print records when a refresh fails', async () => {
    mocks.fetch.mockResolvedValueOnce({ volunteers: volunteers.slice(0, 5), isFiltered: true })
    render(<PrintCenter />)
    const reload = await screen.findByRole('button', { name: 'Load All Records' })
    expect(document.querySelector('.id-print-root')).not.toBeNull()
    mocks.fetch.mockRejectedValueOnce(new Error('Refresh unavailable'))
    fireEvent.click(reload)
    expect(document.querySelector('.id-print-root')).toBeNull()
    expect(await screen.findByRole('alert')).toHaveTextContent('Refresh unavailable')
    expect(document.querySelector('.id-print-root')).toBeNull()
  })

  it('keeps printing disabled when record loading fails', async () => {
    mocks.fetch.mockRejectedValueOnce(new Error('Records unavailable'))
    render(<PrintCenter />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Records unavailable')
    expect(screen.getByRole('button', { name: 'Print Batch' })).toBeDisabled()
    expect(document.querySelector('.id-print-root')).toBeNull()
  })

  it('does not silently print all records if the saved selection is invalid', async () => {
    localStorage.setItem('print-volunteer-ids:v1', '{"invalid":true}')
    render(<PrintCenter />)
    expect(await screen.findByRole('alert')).toHaveTextContent('saved print selection is invalid')
    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Print Batch' })).toBeDisabled()
  })
})

describe('Photo and font readiness', () => {
  async function realWait(root: HTMLElement, timeout = 1000) {
    const original = await vi.importActual<typeof import('@/app/admin/print/_components/print-assets')>('@/app/admin/print/_components/print-assets')
    return original.waitForPrintAssets(root, timeout)
  }

  it('waits for the image load and decode before finishing', async () => {
    const root = document.createElement('div')
    const image = document.createElement('img')
    root.append(image)
    Object.defineProperty(image, 'complete', { value: false })
    const decode = vi.fn().mockResolvedValue(undefined)
    image.decode = decode
    let finished = false
    const waiting = realWait(root).then(() => { finished = true })
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(finished).toBe(false)
    fireEvent.load(image)
    await waiting
    expect(decode).toHaveBeenCalledOnce()
  })

  it('rejects broken images and times out unavailable images', async () => {
    const root = document.createElement('div')
    const image = document.createElement('img')
    root.append(image)
    Object.defineProperty(image, 'complete', { value: true, configurable: true })
    await expect(realWait(root)).rejects.toThrow('photo could not be loaded')
    Object.defineProperty(image, 'complete', { value: false })
    await expect(realWait(root, 10)).rejects.toThrow('timed out')
  })
})
