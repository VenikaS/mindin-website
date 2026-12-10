import { proxyCalendarRequest, proxyJsonError } from "../../_utils/calendarBackend";

export async function GET(request: Request) {
  try {
    return await proxyCalendarRequest(request, "/google/status");
  } catch (error) {
    return proxyJsonError(error, "Unable to load Google status");
  }
}
