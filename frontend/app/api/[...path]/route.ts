import { isAxiosError } from "axios";
import { backend } from "@/lib/api";

export async function GET(request: Request, ctx: RouteContext<"/api/[...path]">) {
  const { path } = await ctx.params;
  try {
    const response = await backend.get(`${path.join("/")}/`);
    return Response.json(response.data);
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      return Response.json(error.response.data, { status: error.response.status });
    }
    throw error;
  }
}
