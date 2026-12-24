// A few options side by side, one of them chosen.
export default function Choice({ label, options, value, onChange }) {
  return (
    <div className="periods" role="group" aria-label={label}>
      {options.map(([key, name]) => <button key={key} type="button" className={key === value ? 'outline-button active' : 'outline-button'} aria-pressed={key === value} onClick={() => onChange(key)}>{name}</button>)}
    </div>
  )
}
