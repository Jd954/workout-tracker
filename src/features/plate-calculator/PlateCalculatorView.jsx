// Owned by slice: plate-calculator
import { PlaceholderCard } from '../../components/PlaceholderCard.jsx';

export function PlateCalculatorView({ onBack }) {
  return (
    <>
      <div className="row head">
        <h1>Plate Calculator</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </div>
      <PlaceholderCard
        title="Barbell Plate Calculator"
        description="Calculate exact plates per side for any target weight in lb or kg."
        slice="src/features/plate-calculator/*"
      />
    </>
  );
}
