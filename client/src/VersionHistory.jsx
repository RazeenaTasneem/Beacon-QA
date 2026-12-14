export default function VersionHistory({ history, back }) {
  return <>
    <button onClick={back}>Back to current runbook</button>
    <h2>Version History</h2>
    {!history.length && <p>No previous versions yet. Editing this runbook will save its current version.</p>}
    {history.map(book => <details className="rbStep" key={book.version}>
      <summary>
        <strong>Version {book.version} · {book.title}</strong>
        {' — '}<time dateTime={book.createdAt}>{new Date(book.createdAt).toLocaleString()}</time>
      </summary>
      <p>Service: {book.service || 'Unspecified'} · Category: {book.category || 'Unspecified'}</p>
      <p>Status: {book.status}</p>
      <p>{book.description || 'No description'}</p>
      <h3>Steps</h3>
      {!book.steps.length && <p>No steps</p>}
      {book.steps.map((step, index) => <article key={index}>
        <h4>{index + 1}. {step.title}</h4>
        <p>{step.instruction}</p>
        <strong>Expected outcome</strong>
        <p>{step.expectedOutcome}</p>
      </article>)}
    </details>)}
  </>
}
