import { IDCard } from '@/components/volunteers/IDCard'
import type { PrintSheet, PrintVolunteer } from './print-layout'

export const PRINT_LAYOUT_STYLES = `
  .id-print-sheet { --id-card-width:54mm; --id-card-height:86mm; position:relative; box-sizing:border-box; width:210mm; height:297mm; padding:5mm; background:#fff; color:#000; flex:none; }
  .id-print-sheet[data-card-size="large"] { --id-card-width:60mm; --id-card-height:95mm; }
  .id-print-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); grid-template-rows:repeat(3,var(--id-card-height)); gap:.5mm; align-content:start; justify-items:center; }
  .id-print-cell { position:relative; width:var(--id-card-width); height:var(--id-card-height); min-width:0; break-inside:avoid; }
  .id-print-cell > .print-artifact { box-sizing:border-box; flex:none; }
  .id-print-preview .id-print-sheet { margin-bottom:15mm; box-shadow:0 2px 8px #0002; }
  .id-print-caption { position:absolute; top:100%; left:0; margin-top:3mm; font-size:11px; color:var(--muted-foreground); }
`

export function PrintSheets({ sheets, cardSize, onPrintSingle, forPrint = false, disabled = false }: { sheets: PrintSheet[]; cardSize: 'standard' | 'large'; onPrintSingle?: (volunteer: PrintVolunteer) => void; forPrint?: boolean; disabled?: boolean }) {
  return <>
    <style>{PRINT_LAYOUT_STYLES}</style>
    {sheets.map((sheet, index) => <section className="id-print-sheet" data-card-size={cardSize} data-side={sheet.type} key={`${sheet.pageNum}-${sheet.type}`} aria-label={`Sheet ${sheet.pageNum}, ${sheet.type}`}>
      <div className="id-print-grid">{sheet.data.map((volunteer, slot) => <div className="id-print-cell group" data-volunteer-id={volunteer?.id} key={slot}>
        {volunteer && <>
          <IDCard volunteer={volunteer} size={cardSize} side={sheet.type} printReady={forPrint} />
          {onPrintSingle && <div className="print-card-actions absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center rounded-lg z-50"><button type="button" disabled={disabled} onClick={() => onPrintSingle(volunteer)} className="ui-button ui-button-primary px-3 text-xs">Print Single Card</button></div>}
        </>}
      </div>)}</div>
      {!forPrint && <div className="id-print-caption">Page {index + 1} · {sheet.type.toUpperCase()} (Sheet {sheet.pageNum})</div>}
    </section>)}
  </>
}
