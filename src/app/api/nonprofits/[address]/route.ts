import { AppError } from "@/lib/errors";
import { handleError, json } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { nonprofitDto } from "@/lib/serialize";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;
    const normalized = address.toLowerCase();

    const nonprofit = await prisma.nonprofit.findUnique({
      where: { address: normalized },
      include: { _count: { select: { grants: true } } },
    });

    if (!nonprofit) {
      throw new AppError(404, "Nonprofit not indexed yet", "not_found");
    }

    return json(nonprofitDto(nonprofit));
  } catch (error) {
    return handleError(error);
  }
}
