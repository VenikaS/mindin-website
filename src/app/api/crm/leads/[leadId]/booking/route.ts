import { proxyCalendarRequest, proxyJsonError } from "../../../../_utils/calendarBackend";

export async function GET(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  try {
    const { leadId } = await context.params;
    return await proxyCalendarRequest(request, `/crm/leads/${leadId}/booking`);
  } catch (error) {
    return proxyJsonError(error, "Unable to load lead booking");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  try {
    const { leadId } = await context.params;
    return await proxyCalendarRequest(request, `/crm/leads/${leadId}/booking`);
  } catch (error) {
    return proxyJsonError(error, "Unable to reschedule lead booking");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  try {
    const { leadId } = await context.params;
    return await proxyCalendarRequest(request, `/crm/leads/${leadId}/booking`);
  } catch (error) {
    return proxyJsonError(error, "Unable to cancel lead booking");
  }
}
