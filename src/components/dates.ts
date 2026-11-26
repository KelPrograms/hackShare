// Dates arrive as 'YYYY-MM-DD'. Formatting them in UTC keeps the day from shifting in the viewer's time zone.
const fmt = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** "Jan 9 – 11, 2027"-style range (Intl handles shared months/years). */
export function formatDateRange(startsOn: string, endsOn: string): string {
  return fmt.formatRange(new Date(`${startsOn}T00:00:00Z`), new Date(`${endsOn}T00:00:00Z`))
}
