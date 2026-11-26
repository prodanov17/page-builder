import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

const Home = lazy(() => import("./pages/Home"));
const Preview = lazy(() => import("./pages/Preview"));
const Project = lazy(() => import("./pages/Project"));
const ProjectsList = lazy(() => import("./pages/ProjectsList"));

const RouteFallback = () => (
  <div className="flex h-screen items-center justify-center font-sans text-slate-600">
    Loading…
  </div>
);

function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/projects" element={<ProjectsList />} />
        <Route path="/project/:projectId" element={<Project />} />
        <Route path="/preview/:projectId/:pageSlug?" element={<Preview />} />
        <Route path="*" element={<div>Not Found</div>} />
      </Routes>
    </Suspense>
  );
}

export default App;
