import { useEffect, useRef } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import ProjectPage from './pages/ProjectPage';
import Seo from './components/Seo/Seo';
import Stage from './experience/Stage';
import { restOf, stage } from './experience/store';

/** Takes the page to the section in the address, or back to where it was. */
function ScrollManager() {
  const { key, hash } = useLocation();
  const type = useNavigationType();
  const left = useRef(new Map<string, number>());

  useEffect(() => {
    const places = left.current;
    const before = type === 'POP' ? places.get(key) : undefined;
    const section = hash ? document.getElementById(hash.slice(1)) : null;
    if (before !== undefined) stage.travel(before);
    else if (section || type !== 'POP')
      stage.travel(section ? restOf(section) : 0);

    const keep = () => places.set(key, window.scrollY);
    window.addEventListener('scroll', keep, { passive: true });
    return () => window.removeEventListener('scroll', keep);
  }, [key, hash, type]);

  return null;
}

function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Seo />
      <Stage />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/work/:slug" element={<ProjectPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <ScrollManager />
      <Analytics />
    </>
  );
}

export default App;
