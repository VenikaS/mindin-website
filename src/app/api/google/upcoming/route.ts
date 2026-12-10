import { proxyCalendarRequest, proxyJsonError } from "../../_utils/calendarBackend";

export async function GET(request: Request) {
  try {
    return await proxyCalendarRequest(request, "/google/upcoming");
  } catch (error) {
    return proxyJsonError(error, "Unable to load upcoming Google Calendar events");
  }
}
