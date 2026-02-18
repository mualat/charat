import { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Home } from './pages/Home';
import { getAvailableGeneratorIds, GENERATOR_PAGES, PageLoader } from './pages/generatorRegistry';

function App() {
  const generatorIds = getAvailableGeneratorIds();

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        {generatorIds.map((id) => {
          const Page = GENERATOR_PAGES[id];
          if (!Page) return null;
          return <Route key={id} path={`/${id}`} element={<Page />} />;
        })}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
