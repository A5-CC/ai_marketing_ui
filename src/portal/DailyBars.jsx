import { useState } from 'react'
import { shortDate } from '../money'

const shortDay = (day) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// A whole number a little above the tallest bar, so the axis label is easy to read.
function roundUp(value) {
  if (value <= 5) return 5
  const size = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 3, 4, 5, 6, 8, 10].map((step) => step * size).find((step) => step >= value)
}

// The same days as figures, for everyone who cannot use the bars.
export function DailyTable({ days, columns }) {
  return (
    <details className="spaced"><summary>Show as a table</summary>
      <div className="table-scroll"><table className="records numbers">
        <thead><tr><th>Day</th>{columns.map(([title]) => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{[...days].reverse().map((day) => <tr key={day.day}><td>{shortDate(`${day.day}T12:00:00`)}</td>{columns.map(([, field]) => <td key={field}>{day[field].toLocaleString('en-US')}</td>)}</tr>)}</tbody>
      </table></div>
    </details>
  )
}

export default function DailyBars({ title, days, field }) {
  const [active, setActive] = useState(null)
  const total = days.reduce((sum, day) => sum + day[field], 0)
  const top = roundUp(Math.max(...days.map((day) => day[field])))
  const shown = days[active]
  return (
    <figure className="daily-bars">
      <figcaption><span>{title}</span><strong>{total.toLocaleString('en-US')}</strong></figcaption>
      <div className="daily-plot" onMouseLeave={() => setActive(null)}>
        <span className="daily-top">{top.toLocaleString('en-US')}</span>
        <div className="daily-columns" role="img" aria-label={`${title}: ${total} in the last ${days.length} days. The table below has each day.`}>
          {days.map((day, index) => (
            <div key={day.day} className={index === active ? 'daily-column active' : 'daily-column'} onMouseEnter={() => setActive(index)} onClick={() => setActive(index)}>
              <div style={{ height: `${(day[field] / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="daily-axis"><span>{shortDay(days[0].day)}</span><span aria-live="off">{shown ? `${shortDay(shown.day)}: ${shown[field].toLocaleString('en-US')}` : ''}</span><span>Today</span></div>
    </figure>
  )
}
