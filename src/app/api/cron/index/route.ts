import { handleError, json, requireCron } from "@/lib/http";
import { indexOnce } from "@/lib/indexer";

export const maxDuration = 60;

async function run(request: Request) {
  try {
    requireCron(request);
    const result = await indexOnce();
    return json(result);
  } catch (error) {
    return handleError(error);
  }
}

export const GET = run;
export const POST = run;
