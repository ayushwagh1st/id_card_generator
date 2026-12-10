import type { IDCardProps } from '@/components/volunteers/IDCard'

export type PrintVolunteer = IDCardProps['volunteer']
export type PrintMode = 'front' | 'back' | 'duplex'
export interface PrintSheet { type: 'front' | 'back'; data: (PrintVolunteer | null)[]; pageNum: number }
export const CARDS_PER_SHEET = 9
export const SHEETS_PER_BATCH = 20

export function buildPrintSheets(volunteers: PrintVolunteer[], mode: PrintMode): PrintSheet[] {
  const sheets: PrintSheet[] = []
  for (let offset = 0; offset < volunteers.length; offset += CARDS_PER_SHEET) {
    const front: (PrintVolunteer | null)[] = volunteers.slice(offset, offset + CARDS_PER_SHEET)
    while (front.length < CARDS_PER_SHEET) front.push(null)
    const pageNum = offset / CARDS_PER_SHEET + 1
    if (mode !== 'back') sheets.push({ type: 'front', data: front, pageNum })
    if (mode !== 'front') {
      const back = []
      for (let column = 0; column < CARDS_PER_SHEET; column += 3) back.push(...front.slice(column, column + 3).reverse())
      sheets.push({ type: 'back', data: back, pageNum })
    }
  }
  return sheets
}
