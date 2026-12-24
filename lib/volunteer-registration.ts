export const volunteerLanguages = ['Hindi', 'Marathi', 'English'] as const
export type VolunteerLanguage = (typeof volunteerLanguages)[number]

const eventDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })

export function getEventDate() {
  return eventDateFormatter.format(new Date())
}

export function getVolunteerAge(volunteer: { date_of_birth?: string | null; age?: number | null }, today = getEventDate()) {
  const birthDate = volunteer.date_of_birth
  if (!birthDate) return volunteer.age ?? null

  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years
}
