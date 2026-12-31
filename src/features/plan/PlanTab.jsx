// Owned by slice: plan
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function PlanTab() {
  return (
    <>
      <div className="row head">
        <h1>Plan</h1>
      </div>
      <PlaceholderCard
        title="Weekly Plan & Calendar"
        description="Weekly routine editor, monthly calendar with status dots, and one-off day overrides."
        slice="src/features/plan/*"
      />
    </>
  );
}
