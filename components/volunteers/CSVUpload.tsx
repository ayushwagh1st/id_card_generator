'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { UploadCloud, CheckCircle2, AlertCircle, Download, Loader2, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { bulkImportVolunteersAction } from '@/server/actions/volunteers'
import { getModelsDataAction } from '@/app/admin/models/actions.server'
import { GlassCard } from '@/components/ui/GlassCard'
import { bulkImportVolunteerSchema } from '@/lib/validations'
import { volunteerLanguages } from '@/lib/volunteer-registration'
import type { z } from 'zod'

type VolunteerImport = z.output<typeof bulkImportVolunteerSchema>[number]
type PreviewRow = VolunteerImport & { original_model_name: string }
type ImportResult = { error?: string; count?: number; duplicates?: number }
type ImportModel = { id: string; name: string }

interface CSVUploadProps {
  onUploadSuccess?: () => void
  supervisedModels?: ImportModel[]
  importVolunteers?: (rows: VolunteerImport[]) => Promise<ImportResult>
}

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0)
  if (lines.length < 2) return []
  const splitLine = (l: string) => {
    const res: string[] = []
    let curr = ''
    let inQuotes = false
    for (let i = 0; i < l.length; i++) {
      const c = l[i]
      if (c === '"') inQuotes = !inQuotes
      else if (c === ',' && !inQuotes) { res.push(curr.trim()); curr = '' }
      else curr += c
    }
    res.push(curr.trim())
    return res
  }
  const headers = splitLine(lines[0])
  return lines.slice(1).map(line => {
    const values = splitLine(line)
    const row: Record<string, string> = {}
    headers.forEach((h, i) => { row[h] = values[i] || '' })
    return row
  })
}

const downloadTemplate = () => {
  const headers = "Full Name,Mobile Number,Gender,Date of Birth,Languages Spoken,Model Name,Emergency Contact,Designation,Team,Address,Remarks"
  const sample = "John Doe,9876543210,Male,2000-05-20,Hindi; Marathi,Main Stage,+91 1234567890,Usher,Alpha,123 Street,"
  const csvContent = `${headers}\n${sample}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  link.setAttribute('download', 'volunteer_import_template.csv')
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export function CSVUpload({ onUploadSuccess, supervisedModels, importVolunteers = bulkImportVolunteersAction }: CSVUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [validationResults, setValidationResults] = useState<{ valid: PreviewRow[]; errors: string[] } | null>(null)
  const [importing, setImporting] = useState(false)
  const [results, setResults] = useState<ImportResult | null>(null)

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setError(null)
      setResults(null)
      setValidationResults(null)
    }
  }

  const previewCSV = async () => {
    if (!file) return

    try {
      const text = await file.text()
      const data = parseCSV(text)
      const valid: PreviewRow[] = []
      const errors: string[] = []
      
      if (supervisedModels?.length === 0) {
        setError('You need a supervised model before importing volunteers.')
        return
      }
      const modelsData: ImportModel[] | null = supervisedModels ?? await getModelsDataAction()
      const modelMap = new Map((modelsData ?? []).map(model => [model.name.toLowerCase(), model.id]))

      data.forEach((row, index) => {
        const name = row['Full Name']?.trim()
        const mobile = (row['Mobile Number'] || row['Mobile'])?.trim()
        
        if (!name || !mobile) {
          errors.push(`Row ${index + 2}: Missing required fields (Full Name or Mobile Number)`)
          return
        }
        const rowModelName = row['Model Name'] || row['Model'] || ''
        const matchedModelId = modelMap.get(rowModelName.toLowerCase())
        if (supervisedModels && rowModelName && !matchedModelId) {
          errors.push(`Row ${index + 2}: Model "${rowModelName}" is outside your supervised models.`)
          return
        }

        const birthDate = row['Date of Birth'] || null
        const languages = (row['Languages Spoken'] || '').split(/[;,]/)
          .map(language => language.trim().toLowerCase())
          .filter(Boolean)
          .map(language => volunteerLanguages.find(option => option.toLowerCase() === language) ?? language)
        const parsed = bulkImportVolunteerSchema.element.safeParse({
          full_name: name,
          mobile_number: mobile,
          gender: row['Gender'] || 'Male',
          age: !birthDate && row['Age'] ? Number(row['Age']) : null,
          date_of_birth: birthDate,
          languages_spoken: languages,
          emergency_contact: row['Emergency Contact'] || row['Emergency'] || '',
          address: row['Address'] || '',
          role: row['Role'] || row['Designation'] || 'Volunteer',
          model_id: matchedModelId ?? supervisedModels?.[0]?.id ?? null,
          status: supervisedModels ? 'Pending' : 'Approved',
          accommodation: ['yes', 'true'].includes((row['Accommodation'] || '').toLowerCase()),
          branch: row['Branch'] || row['City'] || 'General',
        })
        if (!parsed.success) {
          errors.push(`Row ${index + 2}: ${parsed.error.issues[0].message}`)
          return
        }
        valid.push({ ...parsed.data, original_model_name: rowModelName || supervisedModels?.[0]?.name || '' })
      })

      setValidationResults({ valid, errors })
    } catch (err: any) {
      setError(`CSV Parsing Failed: ${err.message}`)
    }
  }

  const confirmImport = async () => {
    if (!validationResults || validationResults.valid.length === 0) return
    setImporting(true)
    
    try {
      const res = await importVolunteers(validationResults.valid)
      if (res.error) {
        toast.error(res.error)
      } else {
        const importedCount = res.count ?? validationResults.valid.length
        setResults({ ...res, count: importedCount })
        toast.success('Roster import complete', { description: `${importedCount} volunteer ${importedCount === 1 ? 'profile was' : 'profiles were'} imported. Review the results below.` })
        onUploadSuccess?.()
      }
    } catch (err: any) {
      toast.error(err.message || 'Bulk import failed')
    } finally {
      setImporting(false)
    }
  }

  return (
    <GlassCard className="p-6 md:p-8" glowColor="purple">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200/50 dark:border-slate-800/60">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-purple-500 mb-1">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>CSV Batch Import</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Bulk Import Volunteer Records
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Enter birth dates as YYYY-MM-DD and separate languages with semicolons.
          </p>
        </div>
        <Button variant="outline" onClick={downloadTemplate} className="gap-2 shrink-0">
          <Download className="w-3.5 h-3.5" />
          Download Sample Template
        </Button>
      </div>

      <div className="space-y-6 pt-6">
        {!validationResults && !results && (
          <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center hover:border-blue-500/50 focus-within:outline-2 focus-within:outline-ring focus-within:outline-offset-4 transition-colors relative bg-white/40 dark:bg-slate-900/40">
            <input 
              aria-label="Upload volunteer CSV file"
              type="file" 
              accept=".csv" 
              onChange={handleFileUpload} 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {file ? file.name : 'Drop your CSV file here or click to browse'}
                </p>
                <p className="text-xs text-slate-400 mt-1">Supports UTF-8 formatted .csv files</p>
              </div>
              {file && (
                <Button onClick={(e) => { e.stopPropagation(); previewCSV() }} className="mt-2 z-20">
                  Parse & Validate Dataset
                </Button>
              )}
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="p-4 rounded-lg border border-destructive text-destructive text-sm">
            {error}
          </div>
        )}

        {validationResults && !results && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-500">
                <CheckCircle2 className="w-4 h-4" />
                {validationResults.valid.length} Valid Records Ready
              </div>
              {validationResults.errors.length > 0 && (
                <div className="px-3 py-1 bg-rose-500/10 text-rose-500 rounded-full border border-rose-500/20 font-medium">
                  {validationResults.errors.length} Invalid Records
                </div>
              )}
            </div>

            {validationResults.errors.length > 0 && <section className="import-validation-errors" aria-label="CSV rows needing correction" role="alert"><h3>Rows needing correction</h3><p>Correct these rows in your CSV file, then upload it again. Only valid rows will be imported.</p><ul>{validationResults.errors.map((message: string, index: number) => <li key={`${index}-${message}`}>{message}</li>)}</ul></section>}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Model Area</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Accomm.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {validationResults.valid.slice(0, 50).map(row => (
                  <TableRow key={`${row.full_name}-${row.mobile_number}`}>
                    <TableCell className="font-semibold">{row.full_name}</TableCell>
                    <TableCell className="text-slate-500">{row.mobile_number}</TableCell>
                    <TableCell>{row.original_model_name || 'None'}</TableCell>
                    <TableCell>{row.branch}</TableCell>
                    <TableCell className="font-medium text-emerald-500">{row.accommodation ? 'Yes' : 'No'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setFile(null); setValidationResults(null) }}>Cancel</Button>
              <Button 
                onClick={confirmImport} 
                disabled={importing || validationResults.valid.length === 0}
                className="gap-2"
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                Confirm Import {validationResults.valid.length} Records
              </Button>
            </div>
          </div>
        )}

        {results && (
          <div className="space-y-3 p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-white">Import Completed Successfully</h4>
            <div className="flex gap-4 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {results.count} Inserted
              </div>
              {!!results.duplicates && (
                <div className="flex items-center gap-1.5 text-amber-500">
                  <AlertCircle className="h-4 w-4" />
                  {results.duplicates} Skipped (Duplicates)
                </div>
              )}
            </div>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => { setFile(null); setResults(null) }}>
              Upload Another File
            </Button>
          </div>
        )}
      </div>
    </GlassCard>
  )
}
