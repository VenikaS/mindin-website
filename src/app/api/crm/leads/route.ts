import {
  DEFAULT_ORG_IDENTIFIER,
  proxyCalendarRequest,
  proxyJsonError,
} from "../../_utils/calendarBackend";

export async function POST(request: Request) {
  try {
    return await proxyCalendarRequest(
      request,
      `/crm/public/${encodeURIComponent(DEFAULT_ORG_IDENTIFIER)}/leads`,
      { includeAuthorization: false }
    );
  } catch (error) {
    return proxyJsonError(error, "Unable to submit request");
  }
}
