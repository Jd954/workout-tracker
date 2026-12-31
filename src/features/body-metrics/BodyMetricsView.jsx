// Owned by slice: body-metrics
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function BodyMetricsView({ onBack }) {
  return (
    <>
      <div className="row head">
        <h1>Body & Measurements</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </div>
      <PlaceholderCard
        title="Body Weight & Measurements"
        description="Track body weight, waist, chest, arms, thighs, and body fat % over time."
        slice="src/features/body-metrics/*"
      />
    </>
  );
}
