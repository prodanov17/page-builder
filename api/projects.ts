import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  saveProjectVersion,
} from "../src/server/persistence/postgresProjectRepository";
import type { ApiRequest, ApiResponse } from "./http";
import { demoOwnerId, parseBody, queryValue, sendError } from "./http";

export default async function handler(
  request: ApiRequest,
  response: ApiResponse,
) {
  response.setHeader("Cache-Control", "no-store");
  const ownerId = demoOwnerId();
  try {
    if (request.method === "GET") {
      const id = queryValue(request.query.id);
      if (!id) {
        response.status(200).json({ projects: await listProjects(ownerId) });
        return;
      }
      const project = await getProject(ownerId, id);
      if (!project) {
        response.status(404).json({ error: "Project not found." });
        return;
      }
      response.status(200).json(project);
      return;
    }

    if (request.method === "POST" || request.method === "PUT") {
      const { document } = parseBody(request.body);
      const result = request.method === "POST"
        ? await createProject(ownerId, document)
        : await saveProjectVersion(ownerId, document);
      response.status(request.method === "POST" ? 201 : 200).json(result);
      return;
    }

    if (request.method === "DELETE") {
      const id = queryValue(request.query.id);
      if (!id) throw new Error("Project ID is required.");
      const deleted = await deleteProject(ownerId, id);
      response.status(deleted ? 200 : 404).json(
        deleted ? { deleted: true } : { error: "Project not found." },
      );
      return;
    }

    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendError(response, error);
  }
}
