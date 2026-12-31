// Owned by slice: notes-import
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function NotesImportView({ onBack }) {
  return (
    <>
      <div className="row head">
        <h1>Import from Notes</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </div>
      <PlaceholderCard
        title="Import from Apple Notes"
        description="Paste a workout note or upload a text file, review parsed exercises and supersets, and save."
        slice="src/features/notes-import/*"
      />
    </>
  );
}
