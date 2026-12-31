// Owned by slice: progress
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function ProgressTab() {
  return (
    <>
      <div className="row head">
        <h1>Progress</h1>
      </div>
      <PlaceholderCard
        title="Charts & Week Streaks"
        description="Exercise progress charts (top weight, est. 1RM, volume, reps, cardio) and weekly streak tiles."
        slice="src/features/progress/*"
      />
    </>
  );
}
