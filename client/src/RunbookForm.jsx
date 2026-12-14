import { useState } from 'react'

function Field({ label, value, onChange, required, multiline }) {
  const Control = multiline ? 'textarea' : 'input'
  return <label>{label}{required && ' *'}
    <Control required={required} value={value} rows={multiline ? 3 : undefined}
      onChange={event => onChange(event.target.value)} />
  </label>
}

export default function RunbookForm({ book, busy, error, onSave, onCancel }) {
  const [fields, setFields] = useState({
    title: book?.title ?? '', description: book?.description ?? '',
    category: book?.category ?? '', service: book?.service ?? '', status: book?.status ?? 'draft',
  })
  const [steps, setSteps] = useState(() => (book?.steps ?? []).map((step, key) => ({ key, step })))
  const field = name => ({
    value: fields[name], onChange: value => setFields({ ...fields, [name]: value }),
  })
  function move(index, offset) {
    const next = [...steps]
    const [item] = next.splice(index, 1)
    next.splice(index + offset, 0, item)
    setSteps(next)
  }
  function add() {
    setSteps([...steps, {
      key: crypto.randomUUID(), step: { title: '', instruction: '', expectedOutcome: '' },
    }])
  }

  return <form onSubmit={event => {
    event.preventDefault()
    onSave({ ...fields, steps: steps.map(item => item.step) })
  }}>
    <fieldset disabled={busy}>
      <h2>{book ? 'Edit runbook' : 'Create Runbook'}</h2>
      <p>Fields marked * are required.</p>
      <Field label="Title" required {...field('title')} />
      <Field label="Description" multiline {...field('description')} />
      <div className="rbColumns">
        <Field label="Service or system" {...field('service')} />
        <Field label="Category" {...field('category')} />
        <label>Status<select value={fields.status} onChange={event => field('status').onChange(event.target.value)}>
          <option value="draft">Draft</option><option value="published">Published</option>
        </select></label>
      </div>
      <h3>Steps</h3>
      {!steps.length && <p>No steps yet. Add a step to document your procedure.</p>}
      {steps.map(({ key, step }, index) => {
        const input = name => ({
          required: true, value: step[name],
          onChange: value => setSteps(steps.map(item => item.key === key
            ? { key, step: { ...step, [name]: value } } : item)),
        })
        return <fieldset className="rbStep" key={key}>
          <legend>Step {index + 1}</legend>
          <Field label="Step title" {...input('title')} />
          <Field label="Instruction" multiline {...input('instruction')} />
          <Field label="Expected outcome" multiline {...input('expectedOutcome')} />
          <div className="rbActions">
            <button type="button" disabled={!index} onClick={() => move(index, -1)}>Move up</button>
            <button type="button" disabled={index === steps.length - 1} onClick={() => move(index, 1)}>Move down</button>
            <button type="button" className="danger" onClick={() => setSteps(steps.filter(item => item.key !== key))}>Remove</button>
          </div>
        </fieldset>
      })}
      <button type="button" onClick={add}>+ Add step</button>
      {error && <p role="alert">{error}</p>}
      <div className="rbActions">
        <button className="primary">{busy ? 'Saving…' : 'Save runbook'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>
}
