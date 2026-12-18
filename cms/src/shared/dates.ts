// Days and times in Vienna: everything on the site is planned in local time (Europe/Vienna), the
// database stores UTC. Pure functions, no database.

// "YYYY-MM-DD" in Vienna
const viennaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' })

// The day as "YYYY-MM-DD" in Vienna (events are planned in local time)
export function todayInVienna(): string {
  return viennaDay.format(new Date())
}

// "2026-12-24" in Vienna of a stored date
export function dayOf(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? '' : viennaDay.format(date)
}

// "+01:00" in winter, "+02:00" in summer
export function centralEuropeanOffset(day: string, time: string): string {
  const moment = new Date(`${day}T${time}:00Z`)
  const name = Number.isNaN(moment.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Vienna', timeZoneName: 'longOffset' })
        .formatToParts(moment)
        .find((part) => part.type === 'timeZoneName')?.value || ''
  const offset = name.replace('GMT', '')

  return /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : '+01:00'
}
