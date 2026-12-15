import { timezoneOptions } from './timezones'

export function TimezoneSelect({ value, onChange, required = true }: { value: string; onChange: (value: string) => void; required?: boolean }) {
  const regions = [...new Set(timezoneOptions.map((option) => option.region))]
  const currentIsListed = timezoneOptions.some((option) => option.value === value)
  return <select required={required} value={value} onChange={(event) => onChange(event.target.value)}>
    {!value && <option value="" disabled>Select a timezone</option>}
    {value && !currentIsListed && <option value={value}>{value} (current setting)</option>}
    {regions.map((region) => <optgroup key={region} label={region}>
      {timezoneOptions.filter((option) => option.region === region).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </optgroup>)}
  </select>
}
