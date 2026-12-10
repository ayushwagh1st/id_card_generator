# ID print verification

Verified on 9 December 2026.

The Print Studio now renders an independent A4 document directly under the page body. Only ID sheets appear in print; screen zoom, scrolling, workspace controls and sheet captions stay in the preview. The last sheet has no forced trailing page break.

Single-card printing prepares its own front/back sheets without changing the loaded roster. Printing waits for photos to load and decode and for fonts to be ready. Preparation failures show a retryable error. Repeated clicks are blocked during preparation, navigation cancels a pending print, and failed record refreshes remove stale printable content.

## Live website check

Checked the existing signed-in Chrome session at `http://localhost:3000/admin/print`. With six loaded records and 80% preview zoom, Print Batch opened a two-page print preview containing the card fronts and backs, including loaded photos. Workspace controls and extra blank pages were absent. No physical printer job was submitted.

## Automated verification

The final production build passed, including TypeScript checking and offline asset packaging. Focused ESLint checks passed for all changed print components and tests. `git diff --check` reported no whitespace errors.

The 15 focused tests cover partial-sheet mirroring, multiple sheets, batch boundaries, single-card isolation and restoration, duplicate clicks, preparation errors, failed record loads, invalid saved selections, navigation during preparation, stale records after refresh, and photo load/decode/timeout handling.

The browser PDF check uses the actual card components and production CSS with synthetic records. It checks physical dimensions, A4 bounds, reflected front/back positions, white text on the black back header, exclusion of workspace controls, and exact PDF page counts. It also exercises a dark page theme and disabled browser background printing.

| Card size | Records | Sides | PDF pages |
| --- | ---: | --- | ---: |
| Standard, 54 x 86 mm | 5 | Front + back | 2 |
| Large, 60 x 95 mm | 9 | Front + back | 2 |
| Standard | 10 | Front + back | 4 |
| Standard | 1 | Front + back | 2 |
| Standard | 1 | Front | 1 |
| Standard | 1 | Back | 1 |
| Large | 10 | Front | 2 |
| Standard | 9 | Front | 1 |

Generated PDFs are saved in `verification-results/print/`. The nine-card large front and back pages were rendered to images and visually inspected for alignment, clipping and legibility.

Run the checks in PowerShell after installing the project's Playwright Chromium browser:

```powershell
npm run build
npx vitest run __tests__/components/print-output.test.tsx
$env:PRINT_PDF_CHECK = '1'
npx vitest run __tests__/print/print-pdf.test.tsx
Remove-Item Env:PRINT_PDF_CHECK
```

## Printer settings

Use A4 portrait, one page per sheet, 100% scale, no added margins, and disabled browser headers and footers. For automatic duplex, select two-sided printing and Flip on long edge. Screen preview zoom does not change the printed card dimensions. Printer feed alignment and driver scaling still need a paper calibration print on the target printer.
