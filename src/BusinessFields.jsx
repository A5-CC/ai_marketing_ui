import PlaceField from './PlaceField'

// Shared by sign-up and the account pages, so the two never drift apart.
const BUSINESS = [
  { key: 'business_name', label: 'Business name', autoComplete: 'organization', placeholder: 'Your business name', required: true, maxLength: 200 },
  { key: 'website_url', label: 'Business website', type: 'url', autoComplete: 'url', placeholder: 'https://yourbusiness.com', required: true }
]
const OFFERING = [
  { key: 'name', label: 'Product or service name', placeholder: 'For example: Emergency plumbing', required: true, maxLength: 100 },
  { key: 'product_url', label: 'Product or service link', type: 'url', placeholder: 'https://yourbusiness.com/product', required: true },
  { key: 'description', label: 'Product or service description', rows: 4, placeholder: 'Describe what you offer and who it is for.', required: true }
]
const REACH = [['here', 'Only this address or city'], ['10', 'Within 10 miles'], ['25', 'Within 25 miles'], ['50', 'Within 50 miles'], ['100', 'Within 100 miles'],
  ['state', 'The whole state'], ['country', 'Anywhere in the US, or online']]
const LIMITS = { key: 'limitations', label: 'What you cannot or do not do', rows: 4, placeholder: 'For example: no commercial jobs, minimum order $500, no weekend work' }

function Field({ field, value, onChange }) {
  const { key, label, rows, type = 'text', required, ...rest } = field
  const props = { ...rest, required, value: value || '', onChange: (event) => onChange({ [key]: event.target.value }) }
  return <label>{label}{rows ? <textarea rows={rows} {...props} /> : <input type={type} {...props} />}</label>
}

export function BusinessFields({ values, onChange }) {
  return BUSINESS.map((field) => <Field key={field.key} field={field} value={values[field.key]} onChange={onChange} />)
}

export function OfferingFields({ values, onChange }) {
  return (
    <>
      {OFFERING.map((field) => <Field key={field.key} field={field} value={values[field.key]} onChange={onChange} />)}
      <PlaceField placeId={values.place_id || ''} location={values.location || ''} onChange={onChange} />
      <label>How far you work from there
        <select required value={values.service_reach || ''} onChange={(event) => onChange({ service_reach: event.target.value })}>
          <option value="" disabled>Choose one</option>
          {REACH.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <fieldset className="form-section">
        <legend>Limitations</legend>
        <Field field={LIMITS} value={values.limitations} onChange={onChange} />
        <p className="fine-print">We use this to ask people the right questions, so you are not charged for leads you cannot take.</p>
      </fieldset>
    </>
  )
}

// The sign-up form is the business plus the first thing it wants leads for.
export function SignupFields(props) {
  return (
    <>
      <BusinessFields {...props} />
      <h2 className="form-heading">Your first product or service</h2>
      <p className="fine-print">Tell us about one thing you want leads for. You can add more after you log in.</p>
      <OfferingFields {...props} />
    </>
  )
}
