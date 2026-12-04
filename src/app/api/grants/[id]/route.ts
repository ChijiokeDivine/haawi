import { AppError } from "@/lib/errors";
import { handleError, json } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { grantDto } from "@/lib/serialize";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const grant = await prisma.grant.findFirst({
      where: { OR: [{ id }, { grantId: id }] },
      include: { fund: true, nonprofit: true },
    });

    if (!grant) {
      throw new AppError(404, "Grant not found", "not_found");
    }

    return json(grantDto(grant));
  } catch (error) {
    return handleError(error);
  }
}
