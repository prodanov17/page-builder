import {
  listProjectVersions,
  restoreProject,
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
      const projectId = queryValue(request.query.projectId);
      if (!projectId) throw new Error("Project ID is required.");
      response.status(200).json({
        versions: await listProjectVersions(ownerId, projectId),
      });
      return;
    }
    if (request.method === "POST") {
      const body = parseBody(request.body);
      if (
        typeof body.projectId !== "string" ||
        typeof body.version !== "number" ||
        !Number.isInteger(body.version)
      ) {
        throw new Error("A valid project ID and version are required.");
      }
      response.status(200).json(
        await restoreProject(ownerId, body.projectId, body.version),
      );
      return;
    }
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    sendError(response, error);
  }
}
