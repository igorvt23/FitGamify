import type { IncomingMessage, ServerResponse } from "node:http";

import { handleJarvisApi } from "../../src/server/jarvisApi";

type VercelRequest = IncomingMessage & { body?: unknown };
type VercelResponse = ServerResponse & {
  status: (code: number) => VercelResponse;
  json: (value: unknown) => void;
};

export default function handler(request: VercelRequest, response: VercelResponse) {
  return handleJarvisApi(request, response);
}
