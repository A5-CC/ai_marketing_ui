import { useState } from 'react'

// One button press: busy while it runs, then either a confirmation or the reason it failed.
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)

  async function run(work, done = '') {
    setBusy(true)
    setNote(null)
    try {
      await work()
      if (done) setNote({ text: done })
      return true
    } catch (err) {
      setNote({ text: err.message || 'That did not work. Please try again.', failed: true })
      return false
    } finally { setBusy(false) }
  }

  const message = note && <p className={note.failed ? 'form-error' : 'form-note'} role={note.failed ? 'alert' : 'status'}>{note.text}</p>
  return { busy, run, message }
}
