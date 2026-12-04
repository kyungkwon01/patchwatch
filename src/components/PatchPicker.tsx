import { patchLabel } from '../ddragon'

interface PatchPickerProps {
  /** Every patch on offer, newest first. */
  patches: readonly string[]
  from: string
  to: string
  onChange: (from: string, to: string) => void
}

/**
 * Two dropdowns: the older patch and the newer one. "To" only offers
 * patches newer than "from", so an impossible comparison can't be picked.
 */
export function PatchPicker({ patches, from, to, onChange }: PatchPickerProps) {
  const fromChoices = patches.slice(1)
  const toChoices = patches.slice(0, patches.indexOf(from))

  function changeFrom(nextFrom: string) {
    // If "to" is no longer newer than "from", jump to the latest patch.
    const stillNewer = patches.indexOf(to) < patches.indexOf(nextFrom)
    onChange(nextFrom, stillNewer ? to : patches[0])
  }

  return (
    <div className="patch-picker">
      <label className="patch-picker__field">
        <span>From patch</span>
        <select value={from} onChange={(event) => changeFrom(event.target.value)}>
          {fromChoices.map((patch) => (
            <option key={patch} value={patch}>
              {patchLabel(patch)}
            </option>
          ))}
        </select>
      </label>
      <span className="patch-picker__arrow" aria-hidden="true">
        →
      </span>
      <label className="patch-picker__field">
        <span>To patch</span>
        <select value={to} onChange={(event) => onChange(from, event.target.value)}>
          {toChoices.map((patch) => (
            <option key={patch} value={patch}>
              {patchLabel(patch)}
              {patch === patches[0] ? ' (latest)' : ''}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
