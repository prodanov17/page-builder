import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  fetchAllDocuments,
  type ProjectMetadata,
} from "@/data/documentRepository";

const ProjectsList = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectMetadata[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchAllDocuments().then(setProjects).finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 p-4 font-sans sm:p-8">
      <div className="mx-auto max-w-6xl">
        <button
          onClick={() => navigate("/")}
          className="mb-8 flex items-center gap-2 font-semibold text-slate-600 transition hover:text-blue-600"
        >
          <ArrowLeft size={18} /> Back to home
        </button>
        <h1 className="mb-6 text-3xl font-bold text-slate-800">Your projects</h1>
        {loading ? (
          <p className="text-slate-500">Loading projects…</p>
        ) : projects.length === 0 ? (
          <p className="text-slate-500">No projects yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {projects.map((project) => (
              <Link
                to={`/project/${project.id}`}
                key={project.id}
                className="block rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-blue-500 hover:shadow-lg"
              >
                <h2 className="truncate text-lg font-bold text-slate-800">{project.name}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {project.pageCount ?? 1} page{project.pageCount === 1 ? "" : "s"}
                  {project.currentVersion ? ` · v${project.currentVersion}` : " · cached"}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(project.lastModified).toLocaleString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectsList;
