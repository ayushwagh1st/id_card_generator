'use client'

import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getEventDate, volunteerLanguages, type VolunteerLanguage } from '@/lib/volunteer-registration'

interface VolunteerRegistrationFieldsProps {
  birthDate: string
  languages: VolunteerLanguage[]
  onBirthDateChange: (value: string) => void
  onLanguagesChange: (value: VolunteerLanguage[]) => void
  birthDateRequired?: boolean
  disabled?: boolean
}

const labelClass = 'text-[11px] font-bold text-muted-foreground uppercase'

export function VolunteerRegistrationFields({
  birthDate,
  languages,
  onBirthDateChange,
  onLanguagesChange,
  birthDateRequired,
  disabled,
}: VolunteerRegistrationFieldsProps) {
  const id = useId()
  const birthDateId = `${id}-birth-date`
  const languagesId = `${id}-languages`

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor={birthDateId} className={labelClass}>Date of birth{birthDateRequired ? ' *' : ''}</Label>
        <Input
          id={birthDateId}
          name="date_of_birth"
          type="date"
          min="0001-01-01"
          max={getEventDate()}
          autoComplete="off"
          value={birthDate}
          onChange={event => onBirthDateChange(event.target.value)}
          required={birthDateRequired}
          disabled={disabled}
          className="min-h-12"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={languagesId} className={labelClass}>Languages spoken</Label>
        <Select<VolunteerLanguage, true>
          name="languages_spoken"
          multiple
          value={languages}
          onValueChange={onLanguagesChange}
          disabled={disabled}
        >
          <SelectTrigger id={languagesId} className="min-h-12 text-base">
            <SelectValue placeholder="Select all that apply" />
          </SelectTrigger>
          <SelectContent>
            {volunteerLanguages.map(language => (
              <SelectItem key={language} value={language} className="min-h-12">{language}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
