export const TABS = [
  { id: 'workout', label: 'Workout', icon: 'M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12' },
  { id: 'history', label: 'History', icon: 'M12 7.5V12l3 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z' },
  { id: 'progress', label: 'Progress', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  { id: 'plan', label: 'Plan', icon: 'M3.5 10h17M8 3v4M16 3v4M6 5h12a2.5 2.5 0 0 1 2.5 2.5v10.5A2.5 2.5 0 0 1 18 20.5H6A2.5 2.5 0 0 1 3.5 18V7.5A2.5 2.5 0 0 1 6 5Z' },
  { id: 'more', label: 'More', icon: 'M4 7h16M4 12h16M4 17h16' },
];

export function BottomNav({ tab, onSelect }) {
  return (
    <nav id="tabs" aria-label="Main">
      {TABS.map(t => (
        <button
          key={t.id}
          type="button"
          aria-current={tab === t.id ? 'page' : undefined}
          onClick={() => onSelect(t.id)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={t.icon} />
          </svg>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
