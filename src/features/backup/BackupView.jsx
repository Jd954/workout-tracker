// Owned by slice: backup
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function BackupView({ onBack }) {
  return (
    <>
      <div className="row head">
        <h1>Backup & Restore</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </div>
      <PlaceholderCard
        title="Backup & Restore"
        description="Export JSON backups (compatible with v1 and v2) and restore workouts, plans, templates, and metrics."
        slice="src/features/backup/*"
      />
    </>
  );
}
