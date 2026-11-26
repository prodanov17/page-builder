export interface ApiRequest {
  method?: string;
  query: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(value: unknown): void;
  setHeader(name: string, value: string): void;
}

export const parseBody = (body: unknown): Record<string, unknown> => {
  const value = typeof body === "string" ? (JSON.parse(body) as unknown) : body;
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected a JSON object request body.");
  }
  return value as Record<string, unknown>;
};

export const queryValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export const demoOwnerId = () => process.env.DEMO_USER_ID ?? "demo-user";

export const sendError = (response: ApiResponse, error: unknown) => {
  const message = error instanceof Error ? error.message : "Unexpected error.";
  const status = message.includes("not found") ? 404 :
    message.includes("already exists") ? 409 :
      message.includes("DATABASE_URL") ? 503 : 400;
  response.status(status).json({ error: message });
};
