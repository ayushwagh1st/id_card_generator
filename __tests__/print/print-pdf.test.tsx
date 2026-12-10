// @vitest-environment node
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from '@playwright/test'
import { describe, expect, it } from 'vitest'
import { PrintSheets } from '@/app/admin/print/_components/PrintSheets'
import { PRINT_DOCUMENT_STYLES } from '@/app/admin/print/_components/PrintDocument'
import { buildPrintSheets, type PrintMode, type PrintVolunteer } from '@/app/admin/print/_components/print-layout'

// Run after npm run build with PRINT_PDF_CHECK=1; no application account or database is used.
describe.runIf(process.env.PRINT_PDF_CHECK === '1')('Browser-rendered A4 print output', () => {
  it('keeps physical dimensions, mirrored slots and exact page counts in the production CSS', async () => {
    const cssDirectory = path.resolve('.next/static/chunks')
    const css = readdirSync(cssDirectory).filter(name => name.endsWith('.css')).map(name => readFileSync(path.join(cssDirectory, name), 'utf8')).join('\n')
    expect(css).toContain('.print-artifact')
    const destination = path.resolve('verification-results/print')
    mkdirSync(destination, { recursive: true })
    const browser = await chromium.launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.emulateMedia({ media: 'print' })
      const records: PrintVolunteer[] = Array.from({ length: 10 }, (_, index) => ({
        id: `print-test-${index + 1}`, snk_id: `TEST-${String(index + 1).padStart(2, '0')}`,
        name: `Test ${index + 1}`, model: 'Print test', branch: 'Test branch', headName: 'Test head',
        role: 'Volunteer', mobile: `000000000${index}`, emergencyContact: 'Test only',
        photoUrl: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="150"><rect width="120" height="150" fill="#e8e8e8"/><text x="18" y="75" font-size="14">TEST PHOTO</text></svg>')}`,
      }))
      const cases: { count: number; mode: PrintMode; size: 'standard' | 'large' }[] = [
        { count: 5, mode: 'duplex', size: 'standard' },
        { count: 9, mode: 'duplex', size: 'large' },
        { count: 10, mode: 'duplex', size: 'standard' },
        { count: 1, mode: 'duplex', size: 'standard' },
        { count: 1, mode: 'front', size: 'standard' },
        { count: 1, mode: 'back', size: 'standard' },
        { count: 10, mode: 'front', size: 'large' },
        { count: 9, mode: 'front', size: 'standard' },
      ]
      for (const item of cases) {
        const sheets = buildPrintSheets(records.slice(0, item.count), item.mode)
        const markup = renderToStaticMarkup(<>
          <main className="app-workspace" style={{ height: '600px', overflow: 'auto', transform: 'scale(.4)' }}><h1>WORKSPACE MUST NOT PRINT</h1><button>Print settings</button></main>
          <div className="id-print-root"><style>{PRINT_DOCUMENT_STYLES}</style><PrintSheets sheets={sheets} cardSize={item.size} forPrint /></div>
        </>)
        await page.setContent(`<!doctype html><html class="dark"><head><style>${css}</style></head><body class="min-h-full flex flex-col">${markup}</body></html>`)
        await page.evaluate(async () => {
          await document.fonts.ready
          await Promise.all(Array.from(document.images, image => image.decode()))
        })
        expect(await page.locator('main').isVisible()).toBe(false)
        expect(await page.locator('.id-print-root button, .id-print-caption').count()).toBe(0)
        const metrics = await page.locator('.id-print-sheet').evaluateAll(elements => elements.map(sheet => {
          const pageRect = sheet.getBoundingClientRect()
          return { width: pageRect.width, height: pageRect.height, cards: Array.from(sheet.querySelectorAll('.print-artifact'), card => {
            const rect = card.getBoundingClientRect()
            return { width: rect.width, height: rect.height, left: rect.left - pageRect.left, right: rect.right - pageRect.left, bottom: rect.bottom - pageRect.top }
          }) }
        }))
        const mm = 96 / 25.4
        for (const sheet of metrics) {
          expect(sheet.width).toBeCloseTo(210 * mm, 1)
          expect(sheet.height).toBeCloseTo(297 * mm, 1)
          for (const card of sheet.cards) {
            expect(card.width).toBeCloseTo((item.size === 'standard' ? 54 : 60) * mm, 1)
            expect(card.height).toBeCloseTo((item.size === 'standard' ? 86 : 95) * mm, 1)
            expect(card.left).toBeGreaterThan(5 * mm)
            expect(card.right).toBeLessThan(205 * mm)
            expect(card.bottom).toBeLessThan(292 * mm)
          }
        }
        if (item.mode === 'duplex') {
          for (let index = 0; index < sheets.length; index += 2) {
            const positions = await page.locator('.id-print-sheet').evaluateAll(elements => elements.map(sheet => Array.from(sheet.querySelectorAll<HTMLElement>('.id-print-cell[data-volunteer-id]'), cell => ({ id: cell.dataset.volunteerId, x: cell.getBoundingClientRect().x, width: cell.getBoundingClientRect().width }))))
            for (const front of positions[index]) {
              const back = positions[index + 1].find(card => card.id === front.id)!
              expect(front.x + back.x + front.width).toBeCloseTo(210 * mm, 1)
            }
          }
          expect(await page.locator('.id-print-root h4').first().evaluate(element => getComputedStyle(element).color)).toBe('rgb(255, 255, 255)')
        }
        const pdf = await page.pdf({ path: path.join(destination, `${item.size}-${item.count}-${item.mode}.pdf`), preferCSSPageSize: true, displayHeaderFooter: false, printBackground: false })
        // Chromium writes page dictionaries uncompressed, so this counts actual PDF pages.
        expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length).toBe(sheets.length)
      }
    } finally { await browser.close() }
  }, 60000)
})
