import { proxyCalendarRequest, proxyJsonError } from "../../_utils/calendarBackend";

export async function GET(request: Request) {
  try {
    return await proxyCalendarRequest(request, "/google/connect");
  } catch (error) {
    return proxyJsonError(error, "Unable to start Google connection");
  }
}
