import { useEffect, useId, useRef, useState } from 'react'
import { api } from './api'

const CHOOSE = 'Choose your address or city from the list.'

// Typing only searches. The form cannot be sent until a place from the list is chosen.
export default function PlaceField({ placeId, location, onChange }) {
  const id = useId()
  const input = useRef(null)
  const [choices, setChoices] = useState([])
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const text = location.trim()

  useEffect(() => { input.current.setCustomValidity(text && !placeId ? CHOOSE : '') }, [text, placeId])

  useEffect(() => {
    setChoices([])
    setActive(-1)
    setNote('')
    if (placeId || text.length < 3) return undefined
    let current = true
    const timer = setTimeout(async () => {
      try {
        const found = await api.searchPlaces(text)
        if (!current) return
        setChoices(found)
        setNote(found.length ? '' : 'No match found. Check the spelling, and leave out any apartment or suite number.')
      } catch (err) {
        if (current) setNote(err.message || 'Address search is not available right now. Please try again soon.')
      }
    }, 300)
    return () => { current = false; clearTimeout(timer) }
  }, [text, placeId])

  function choose(place) {
    onChange({ place_id: place.id, location: place.label })
    setOpen(false)
  }

  function onKeyDown(event) {
    if (!showing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive(active < 0 && step < 0 ? choices.length - 1 : (active + step + choices.length) % choices.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (active >= 0) choose(choices[active])
    } else if (event.key === 'Escape') setOpen(false)
  }

  const showing = open && choices.length > 0
  return (
    <div className="place-field">
      <label htmlFor={id}>Business address or city</label>
      <input
        id={id} ref={input} type="text" role="combobox" autoComplete="off" required maxLength={200}
        aria-autocomplete="list" aria-expanded={showing} aria-controls={`${id}-list`} aria-describedby={`${id}-note`}
        aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
        placeholder="Start typing, then choose from the list" value={location}
        onChange={(event) => { onChange({ place_id: '', location: event.target.value }); setOpen(true) }}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
      />
      <ul id={`${id}-list`} role="listbox" aria-label="Matching addresses and cities" hidden={!showing}>
        {choices.map((place, index) => (
          // Keep focus in the input, so the list does not close before the click lands.
          <li key={place.id} id={`${id}-${index}`} role="option" aria-selected={index === active} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(place)}>{place.label}</li>
        ))}
      </ul>
      <p id={`${id}-note`} className="fine-print" role="status">{note || (placeId ? 'Address confirmed.' : CHOOSE)}</p>
    </div>
  )
}
