import { proxyCalendarRequest, proxyJsonError } from "../../../../_utils/calendarBackend";

export async function POST(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  try {
    const { leadId } = await context.params;
    return await proxyCalendarRequest(request, `/crm/leads/${leadId}/book`);
  } catch (error) {
    return proxyJsonError(error, "Unable to book lead");
  }
}
