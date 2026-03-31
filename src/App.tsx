import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import ZaehlerstandErfassenPage from '@/pages/ZaehlerstandErfassenPage';

const AblesungErfassenPage = lazy(() => import('@/pages/intents/AblesungErfassenPage'));
const ZaehlertauschPage = lazy(() => import('@/pages/intents/ZaehlertauschPage'));

export default function App() {
  return (
    <HashRouter>
      <ActionsProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="zaehlerstand-erfassen" element={<ZaehlerstandErfassenPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="intents/ablesung-erfassen" element={<Suspense fallback={null}><AblesungErfassenPage /></Suspense>} />
            <Route path="intents/zaehlertausch" element={<Suspense fallback={null}><ZaehlertauschPage /></Suspense>} />
          </Route>
        </Routes>
      </ActionsProvider>
    </HashRouter>
  );
}
