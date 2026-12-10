'use client'

import { useSyncExternalStore, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { PrintSheets } from './PrintSheets'
import type { PrintSheet } from './print-layout'

const subscribe = () => () => {}
export const PRINT_DOCUMENT_STYLES = `
  .id-print-root { display:none; }
  @media print {
    @page { size:A4 portrait; margin:0; }
    html, body { margin:0 !important; padding:0 !important; min-height:0 !important; height:auto !important; background:#fff !important; }
    body { display:block !important; }
    body > *:not(.id-print-root) { display:none !important; }
    .id-print-root { display:block !important; width:210mm; margin:0; padding:0; background:#fff; color:#000; color-scheme:light; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .id-print-root .id-print-sheet { margin:0; box-shadow:none; break-inside:avoid; break-after:page; }
    .id-print-root .id-print-sheet:last-child { break-after:auto; }
    .id-print-root img, .id-print-root svg { display:block; }
  }
`

export function PrintDocument({ sheets, cardSize, rootRef }: { sheets: PrintSheet[]; cardSize: 'standard' | 'large'; rootRef: RefObject<HTMLDivElement | null> }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  if (!mounted || !sheets.length) return null
  return createPortal(<div ref={rootRef} className="id-print-root">
    <style>{PRINT_DOCUMENT_STYLES}</style>
    <PrintSheets sheets={sheets} cardSize={cardSize} forPrint />
  </div>, document.body)
}
