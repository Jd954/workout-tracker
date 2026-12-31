// Shared plan files: public/plans/<slug>.json
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SUB_KEY = 'workout-tracker-shared-plans';

export function planSlugFromSearch(search) {
  const raw = new URLSearchParams(String(search || '').replace(/^\?/, '')).get('plan');
  if (!raw) return null;
  const slug = raw.trim().toLowerCase();
  return SLUG_RE.test(slug) ? slug : null;
}

export function shareUrl(slug, href = globalThis.location?.href || 'https://jd954.github.io/workout-tracker/') {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('plan', slug);
  return url.toString();
}

export function planFileUrl(slug, base = globalThis.document?.baseURI) {
  return new URL('plans/' + slug + '.json', base).href;
}

export function parseSharedPlan(raw, slug) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('That plan file is not valid');
  const id = String(raw.id || slug || '').trim().toLowerCase();
  if (!SLUG_RE.test(id)) throw new Error('That plan file is not valid');
  const version = Number(raw.version);
  if (!Number.isInteger(version) || version < 1) throw new Error('That plan file has no version');
  if (!Array.isArray(raw.days) || !raw.days.length) throw new Error('That plan file has no days');
  const days = raw.days.map((d, i) => ({
    day: typeof d?.day === 'string' && d.day.trim() ? d.day.trim().slice(0, 20) : 'Day ' + (i + 1),
    title: typeof d?.title === 'string' ? d.title.trim().slice(0, 40) : '',
    exercises: (Array.isArray(d?.exercises) ? d.exercises : [])
      .filter(e => e && typeof e.name === 'string' && e.name.trim())
      .map(e => ({
        name: e.name.trim().slice(0, 60),
        sets: Math.max(1, Math.min(20, Math.round(Number(e.sets) || 3))),
        reps: e.reps == null ? '' : String(e.reps).trim().slice(0, 20),
        ...(typeof e.note === 'string' && e.note.trim() ? { note: e.note.trim().slice(0, 200) } : {}),
      })),
  })).filter(d => d.exercises.length);
  if (!days.length) throw new Error('That plan file has no exercises');
  return {
    id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 60) : id,
    version,
    updated: typeof raw.updated === 'string' ? raw.updated.slice(0, 20) : '',
    notes: typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 500) : '',
    days,
  };
}

export const dayName = d => [d.day, d.title].filter(Boolean).join(' · ') || 'Workout';

export function templatesForPlan(plan, slug = plan.id) {
  return plan.days.map((d, i) => ({
    id: 'shared-' + slug + '-' + i,
    name: dayName(d).slice(0, 60),
    updatedAt: Date.now(),
    ex: d.exercises.map(e => ({
      name: e.name,
      sets: e.sets,
      target: {
        sets: e.sets,
        ...(e.reps ? { r: String(e.reps) } : {}),
        ...(e.note ? { note: e.note } : {}),
      },
    })),
  }));
}

export function namedPlanFor(plan, slug = plan.id) {
  const week = Array.from({ length: 7 }, () => ({ label: '', ex: [] }));
  plan.days.slice(0, 7).forEach((d, i) => {
    week[i] = {
      label: (d.title || d.day || '').slice(0, 40),
      ex: d.exercises.map(e => ({
        name: e.name,
        sets: String(e.sets || ''),
        w: '',
        r: String(e.reps || ''),
        m: '',
        d: '',
      })),
    };
  });
  return {
    id: 'shared-' + slug,
    name: plan.name.slice(0, 60),
    source: 'shared',
    createdAt: Date.now(),
    days: week,
  };
}

export function readSubscriptions(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(SUB_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(s => s && SLUG_RE.test(s.slug) && Number.isInteger(Number(s.version)));
  } catch {
    return [];
  }
}

export function writeSubscriptions(list, storage = globalThis.localStorage) {
  storage?.setItem(SUB_KEY, JSON.stringify(list));
}

export function isNewer(remoteVersion, localVersion) {
  return Number(remoteVersion) > Number(localVersion);
}

function exKey(e) {
  return [e.name, e.sets, e.reps || '', e.note || ''].join('|');
}

export function summarizeChanges(previousDays = [], nextDays = []) {
  const lines = [];
  const prev = new Map(previousDays.map(d => [dayName(d), d]));
  const next = new Map(nextDays.map(d => [dayName(d), d]));
  for (const [name, day] of next) {
    if (!prev.has(name)) {
      lines.push('Added ' + name);
      continue;
    }
    const before = prev.get(name).exercises || [];
    const after = day.exercises || [];
    const beforeKeys = new Set(before.map(exKey));
    const afterKeys = new Set(after.map(exKey));
    const beforeNames = new Set(before.map(e => e.name));
    const afterNames = new Set(after.map(e => e.name));
    const added = after.filter(e => !beforeNames.has(e.name)).map(e => e.name);
    const removed = before.filter(e => !afterNames.has(e.name)).map(e => e.name);
    const changed = after.filter(e => beforeNames.has(e.name) && !beforeKeys.has(exKey(e))).map(e => e.name);
    if (added.length) lines.push(name + ': added ' + added.join(', '));
    if (removed.length) lines.push(name + ': removed ' + removed.join(', '));
    if (changed.length) lines.push(name + ': changed ' + changed.join(', '));
  }
  for (const name of prev.keys()) if (!next.has(name)) lines.push('Removed ' + name);
  return lines;
}

export function applySharedPlan(state, plan, slug = plan.id) {
  const templates = templatesForPlan(plan, slug);
  const ids = new Set(templates.map(t => t.id));
  const named = namedPlanFor(plan, slug);
  return {
    ...state,
    templates: [...templates, ...(state.templates || []).filter(t => !ids.has(t.id) && !String(t.id).startsWith('shared-' + slug + '-'))],
    plans: [named, ...(state.plans || []).filter(p => p.id !== named.id)],
  };
}

export function subscriptionRecord(plan, slug = plan.id, previous = null) {
  return {
    slug,
    version: plan.version,
    name: plan.name,
    notes: plan.notes || '',
    days: plan.days,
    dismissedVersion: previous?.dismissedVersion ?? null,
  };
}

export function templatesToSharedPlan(templates, meta = {}) {
  const days = (templates || []).map((t, i) => {
    const parts = String(t.name || '').split(' · ');
    const day = /^day\s+\d+/i.test(parts[0] || '') ? parts[0] : 'Day ' + (i + 1);
    const title = parts.length > 1 ? parts.slice(1).join(' · ') : (day === parts[0] ? '' : (parts[0] || ''));
    return {
      day,
      title,
      exercises: (t.ex || []).map(e => ({
        name: e.name,
        sets: e.sets || e.target?.sets || 3,
        reps: e.target?.r != null ? String(e.target.r) : '',
        ...(e.target?.note ? { note: e.target.note } : {}),
      })),
    };
  });
  return {
    id: meta.id || 'jon-5-day',
    name: meta.name || "Jon's 5-day plan",
    version: Number(meta.version) || 1,
    updated: meta.updated || new Date().toISOString().slice(0, 10),
    notes: meta.notes || '',
    days,
  };
}
