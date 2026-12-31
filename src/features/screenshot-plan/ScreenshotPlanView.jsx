// Owned by slice: screenshot-plan
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function ScreenshotPlanView({ onBack }) {
  return (
    <>
      <div className="row head">
        <h1>Screenshot to Plan</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </div>
      <PlaceholderCard
        title="Create Plan from Screenshot"
        description="Upload a workout plan screenshot, parse days and exercises, edit, and save as your plan or templates."
        slice="src/features/screenshot-plan/*"
      />
    </>
  );
}
