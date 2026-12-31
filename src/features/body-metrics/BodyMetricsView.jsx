import { lazy, Suspense } from 'react';

const load = () => import('./BodyContent.jsx');
const Content = lazy(load);

export function BodyMetricsView(props) {
  return <Suspense fallback={null}><Content {...props} /></Suspense>;
}
