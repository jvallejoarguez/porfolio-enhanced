import { useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import ProjectPage from './pages/ProjectPage';
import Seo from './components/Seo/Seo';
import Experience from './experience/Experience';
import { experience } from './experience/store';

function ScrollManager() {
  const location = useLocation();

  useEffect(() => {
    // Lenis owns the scroll position when it is running, so go through it.
    const { lenis } = experience;

    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target && lenis) {
        // Lenis still has the last page's height, and would stop there.
        lenis.resize();
        lenis.scrollTo(target, { immediate: true, force: true });
      } else target?.scrollIntoView();
      return;
    }

    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  return null;
}

function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Seo />
      <ScrollManager />
      <Experience />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/work/:slug" element={<ProjectPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Analytics />
    </>
  );
}

export default App;
