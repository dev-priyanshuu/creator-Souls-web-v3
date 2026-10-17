import { lazy, Suspense, useLayoutEffect } from 'react';
import { Routes, Route, Outlet, Navigate, useLocation } from 'react-router-dom';
import Layout from './Layout.jsx';
import Home from './pages/Home.jsx';
import Services from './pages/Services.jsx';
import Work from './pages/Work.jsx';
import About from './pages/About.jsx';
import Blog from './pages/Blog.jsx';
import Contact from './pages/Contact.jsx';

const Admin = lazy(() => import('./cms/admin/Admin.jsx'));
// Vercel Speed Insights: real-visitor performance data in the Vercel dashboard (Vercel builds only).
const SpeedInsights = __ON_VERCEL__ ? lazy(() => import('@vercel/speed-insights/react').then((m) => ({ default: m.SpeedInsights }))) : null;

// The shared nav/footer are keyed by route so every navigation gets fresh DOM.
// The page scripts bind listeners straight onto elements, so remounting is what
// keeps them from stacking up as the visitor moves between pages.
function Shell() {
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <Layout key={pathname}>
      <Outlet />
    </Layout>
  );
}

export default function App() {
  return (
    <>
    {SpeedInsights && <Suspense fallback={null}><SpeedInsights /></Suspense>}
    <Routes>
      <Route path="admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="services" element={<Services />} />
        <Route path="work" element={<Work />} />
        <Route path="about" element={<About />} />
        <Route path="blog" element={<Blog />} />
        <Route path="contact" element={<Contact />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </>
  );
}
