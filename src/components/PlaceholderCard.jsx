export function PlaceholderCard({ title, description, slice }) {
  return (
    <div className="card">
      <div className="row">
        <h2>{title}</h2>
        <span className="badge">Phase 2</span>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>{description}</p>
      {slice && <p className="muted small">Owned by: <code>{slice}</code></p>}
    </div>
  );
}
