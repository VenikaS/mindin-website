import { proxyCalendarRequest, proxyJsonError } from "../../../../_utils/calendarBackend";

export async function POST(
  request: Request,
  context: { params: Promise<{ orgIdentifier: string }> }
) {
  try {
    const { orgIdentifier } = await context.params;
    return await proxyCalendarRequest(
      request,
      `/crm/public/${encodeURIComponent(orgIdentifier)}/leads`,
      { includeAuthorization: false }
    );
  } catch (error) {
    return proxyJsonError(error, "Unable to submit request");
  }
}
