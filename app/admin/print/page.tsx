'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import { Printer, RefreshCw, Layers, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { Skeleton } from '@/components/ui/skeleton'
import { getPrintVolunteersAction } from './actions.server'
import { PrintSettings } from './_components/PrintSettings'
import { GlassCard } from '@/components/ui/GlassCard'
import { getPreviewFitZoom } from './_components/preview-fit'
import { buildPrintSheets, SHEETS_PER_BATCH, type PrintSheet, type PrintVolunteer } from './_components/print-layout'
import { PrintSheets } from './_components/PrintSheets'
import { PrintDocument } from './_components/PrintDocument'
import { waitForPrintAssets } from './_components/print-assets'
import { LoadError } from '@/components/ui/load-error'

async function loadPrintData() {
  const savedSelection = localStorage.getItem('print-volunteer-ids:v1')
  let selectedIds: string[] | null = null
  if (savedSelection) {
    const parsed: unknown = JSON.parse(savedSelection)
    if (!Array.isArray(parsed) || !parsed.every(id => typeof id === 'string' && id.length > 0)) throw new Error('The saved print selection is invalid. Select the volunteers again from the roster.')
    selectedIds = parsed
  }
  return getPrintVolunteersAction(selectedIds)
}

export default function PrintCenter() {
  const previewViewportRef = useRef<HTMLDivElement>(null)
  const [fitMode, setFitMode] = useState<'width' | 'page' | null>('width')
  const [volunteers, setVolunteers] = useState<PrintVolunteer[]>([])
  const [loading, setLoading] = useState(true)
  const [isFiltered, setIsFiltered] = useState(false)
  const [cardSize, setCardSize] = useState<'standard' | 'large'>('standard')
  const [printMode, setPrintMode] = useState<'front' | 'back' | 'duplex'>('duplex')
  const [zoom, setZoom] = useState(100)
  const [currentBatch, setCurrentBatch] = useState(1)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isPrinting, setIsPrinting] = useState(false)
  const [printOverride, setPrintOverride] = useState<PrintSheet[] | null>(null)
  const printDocumentRef = useRef<HTMLDivElement>(null)
  const printBusy = useRef(false)

  useEffect(() => {
    const viewport = previewViewportRef.current
    if (!viewport || !fitMode) return
    const resize = () => {
      const style = getComputedStyle(viewport)
      const width = viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const height = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      setZoom(getPreviewFitZoom(width, height, fitMode))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [fitMode])

  const fetchPrintData = useCallback(() => loadPrintData()
    .then(({ volunteers: records, isFiltered: filtered }) => {
      setVolunteers(records)
      setIsFiltered(filtered)
    })
    .catch(err => setLoadError(err instanceof Error ? err.message : 'Could not load print records. Please try again.'))
    .finally(() => setLoading(false)), [])

  const reloadPrintData = () => {
    setLoading(true)
    setLoadError(null)
    setPrintOverride(null)
    void fetchPrintData()
  }

  useEffect(() => {
    fetchPrintData()
  }, [fetchPrintData])

  useEffect(() => {
    const resetPrintDocument = () => setPrintOverride(null)
    window.addEventListener('afterprint', resetPrintDocument)
    return () => window.removeEventListener('afterprint', resetPrintDocument)
  }, [])

  const handlePrint = async (single?: PrintVolunteer) => {
    if (printBusy.current || loading || !volunteers.length || loadError) return
    printBusy.current = true
    setIsPrinting(true)
    try {
      flushSync(() => setPrintOverride(single ? buildPrintSheets([single], printMode) : null))
      const root = printDocumentRef.current
      if (!root) throw new Error('The print document is not ready. Please try again.')
      await waitForPrintAssets(root)
      if (!root.isConnected) return
      window.print()
    } catch (cause) {
      setPrintOverride(null)
      toast.error('Could not prepare the IDs', { description: cause instanceof Error ? cause.message : 'Please refresh the records and try again.' })
    } finally {
      printBusy.current = false
      setIsPrinting(false)
    }
  }

  const clearSelectionFilter = () => {
    localStorage.removeItem('print-volunteer-ids:v1')
    reloadPrintData()
  }

  const printSheets = buildPrintSheets(volunteers, printMode)

  const totalBatches = Math.ceil(printSheets.length / SHEETS_PER_BATCH)
  const safeCurrentBatch = Math.min(currentBatch, totalBatches || 1)
  const currentPrintSheets = printSheets.slice(
    (safeCurrentBatch - 1) * SHEETS_PER_BATCH,
    safeCurrentBatch * SHEETS_PER_BATCH
  )

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <GlassCard className="p-6 md:p-8" glowColor="blue">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              href="/admin/volunteers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 hover:text-blue-600 mb-2"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Volunteers
            </Link>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              Print studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Live A4 sheet layout positioning, real-time scaling, and duplex print rendering.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            {totalBatches > 1 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl glass-pill">
                <button
                  onClick={() => setCurrentBatch(b => Math.max(1, b - 1))}
                  disabled={isPrinting || safeCurrentBatch === 1}
                  aria-label="Previous print batch"
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300">
                  Batch {safeCurrentBatch} / {totalBatches}
                </span>
                <button
                  onClick={() => setCurrentBatch(b => Math.min(totalBatches, b + 1))}
                  disabled={isPrinting || safeCurrentBatch === totalBatches}
                  aria-label="Next print batch"
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {isFiltered && (
              <button
                onClick={clearSelectionFilter}
                disabled={isPrinting || loading}
                className="px-4 py-2 rounded-2xl glass-pill text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2 hover:border-blue-500/40"
              >
                <RefreshCw className="h-3.5 h-3.5" />
                Load All Records
              </button>
            )}

            <button
              onClick={() => { void handlePrint() }}
              disabled={isPrinting || loading || !!loadError || volunteers.length === 0}
              aria-busy={isPrinting}
              className="px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs sm:text-sm shadow-lg shadow-blue-500/25 flex items-center gap-2 disabled:opacity-50"
            >
              {isPrinting ? <Loader2 className="h-4 w-4 operation-spinner" aria-hidden="true" /> : <Printer className="h-4 w-4" aria-hidden="true" />}
              {isPrinting ? 'Preparing print…' : `Print Batch${totalBatches > 1 ? ` ${safeCurrentBatch}` : ''}`}
            </button>
          </div>
        </div>
      </GlassCard>
      {loadError && <LoadError message={loadError} onRetry={reloadPrintData} retrying={loading} />}

      {/* Grid: Print Settings + Interactive Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <PrintSettings
          disabled={isPrinting}
          cardSize={cardSize}
          printMode={printMode}
          zoom={zoom}
          setCardSize={setCardSize}
          setPrintMode={setPrintMode}
          setZoom={value => { setFitMode(null); setZoom(value) }}
          fitMode={fitMode}
          onFitWidth={() => setFitMode('width')}
          onFitPage={() => setFitMode('page')}
        />

        <div className="xl:col-span-3 rounded-3xl glass-panel border border-slate-200/60 dark:border-slate-800/80 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/80 flex flex-wrap gap-3 items-center justify-between bg-slate-100/40 dark:bg-slate-900/40">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-500" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                A4 sheet preview
              </span>
            </div>
            <div className="text-xs font-mono text-slate-500 px-3 py-1 rounded-full bg-slate-200/50 dark:bg-slate-800/50">
              {volunteers.length} Cards • {printSheets.length} Sheets Total
            </div>
          </div>

          <div ref={previewViewportRef} role="region" aria-label="Print preview. Scroll to view all sheets." tabIndex={0} className="print-preview-viewport p-6 overflow-auto flex justify-start">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-6 mt-10 w-full max-w-2xl">
                <div className="grid grid-cols-3 gap-6 w-full p-6">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Skeleton key={i} className="aspect-[54/86] w-full rounded-2xl" />
                  ))}
                </div>
                <p className="text-xs font-medium text-slate-400">Rendering print layout sheets...</p>
              </div>
            ) : volunteers.length === 0 ? (
              <div className="text-center mt-20 text-slate-400">
                <Printer className="w-12 h-12 mx-auto mb-4 opacity-30 text-blue-500" />
                <h3 className="text-base font-semibold text-slate-300">No badges in print queue</h3>
                <p className="text-xs mt-1 text-slate-500">
                  Select attendees from the directory or approve volunteer submissions.
                </p>
              </div>
            ) : (
              <div className="print-preview-scaled-frame" style={{ width: `${210 * zoom / 100}mm`, height: `${312 * currentPrintSheets.length * zoom / 100}mm` }}>
              <div className="id-print-preview" style={{ width: '210mm', transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}>
                <PrintSheets sheets={currentPrintSheets} cardSize={cardSize} onPrintSingle={volunteer => { void handlePrint(volunteer) }} disabled={isPrinting} />
              </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <PrintDocument sheets={loading || loadError ? [] : printOverride || currentPrintSheets} cardSize={cardSize} rootRef={printDocumentRef} />
    </div>
  )
}
