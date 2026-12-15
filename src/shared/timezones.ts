export type TimezoneOption = { value: string; region: string; label: string }

const fallbackTimezones = [
  'Africa/Abidjan', 'Africa/Accra', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi',
  'America/Anchorage', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/New_York', 'America/Sao_Paulo', 'America/Toronto',
  'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Kolkata', 'Asia/Riyadh', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Brisbane', 'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney', 'Europe/Berlin', 'Europe/London', 'Europe/Paris', 'Pacific/Auckland', 'UTC',
]

const supportedTimezones = typeof Intl.supportedValuesOf === 'function'
  ? Intl.supportedValuesOf('timeZone')
  : fallbackTimezones

function offsetLabel(timezone: string): string {
  try {
    const offset = new Intl.DateTimeFormat('en', { timeZone: timezone, timeZoneName: 'longOffset' })
      .formatToParts(new Date())
      .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT'
    return offset === 'GMT' ? 'UTC±00:00' : offset.replace(/^GMT/, 'UTC')
  } catch {
    return 'UTC offset unavailable'
  }
}

export const timezoneOptions: TimezoneOption[] = [...new Set([...supportedTimezones, 'Africa/Lagos', 'UTC'])]
  .filter((timezone) => !timezone.startsWith('Etc/'))
  .map((timezone) => {
    const pieces = timezone.split('/')
    const region = pieces.length > 1 ? pieces[0] ?? 'Other' : 'Other'
    const city = (pieces.at(-1) ?? timezone).replaceAll('_', ' ')
    return { value: timezone, region, label: `${city} (${timezone}) · ${offsetLabel(timezone)}` }
  })
  .sort((a, b) => a.region.localeCompare(b.region) || a.label.localeCompare(b.label))
