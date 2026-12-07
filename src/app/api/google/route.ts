import { proxyCalendarRequest, proxyJsonError } from "../_utils/calendarBackend";

export async function DELETE(request: Request) {
  try {
    return await proxyCalendarRequest(request, "/google");
  } catch (error) {
    return proxyJsonError(error, "Unable to disconnect Google Calendar");
  }
}
