const DEFAULT_ORG_IDENTIFIER = "venika";
const DEFAULT_TIMEZONE = "Asia/Kolkata";

export type BusySlot = {
  start_time: string;
  end_time: string;
  source: "booking" | "google_calendar" | string;
  lead_id: string | null;
  booking_id: string | null;
};

export type BookingAvailability = {
  organization_id: number;
  calendar_connected: boolean;
  start_time: string;
  end_time: string;
  timezone: string;
  busy: BusySlot[];
};

export type PublicSlotStatus =
  | "available"
  | "pending"
  | "booked"
  | "unavailable";

export type PublicSlot = {
  start_time: string;
  end_time: string;
  status: PublicSlotStatus;
};

export type PublicSlotsResponse = {
  date: string;
  timezone: string;
  schedule_configured: boolean;
  calendar_connected: boolean;
  slots: PublicSlot[];
};

export type RequestedSlot = {
  start_time: string;
  end_time: string;
};

export type LandingLeadPayload = {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  requested_slot?: RequestedSlot;
};

export class CalendarApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly detail: unknown
  ) {
    super(message);
    this.name = "CalendarApiError";
  }
}

export type GoogleStatus =
  | {
      connected: true;
      google_email: string;
      calendar_id: string;
      connected_at: string;
    }
  | {
      connected: false;
    };

export type LeadBookingPayload = {
  start_time: string;
  end_time: string;
  timezone: string;
  title?: string;
  description?: string;
};

export function orgIdentifier() {
  return process.env.NEXT_PUBLIC_CRM_ORG_IDENTIFIER || DEFAULT_ORG_IDENTIFIER;
}

export function authHeaders(): HeadersInit {
  if (typeof window === "undefined") {
    return {};
  }

  const token = window.localStorage.getItem("access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function detailMessage(detail: unknown, fallbackMessage: string) {
  if (typeof detail === "string" && detail) {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (!item || typeof item !== "object") {
          return "";
        }

        const validationError = item as { loc?: unknown[]; msg?: unknown };
        const field = Array.isArray(validationError.loc)
          ? validationError.loc.filter((part) => part !== "body").join(".")
          : "";
        const message =
          typeof validationError.msg === "string"
            ? validationError.msg
            : "Invalid value";

        return field ? `${field}: ${message}` : message;
      })
      .filter(Boolean)
      .join("\n") || fallbackMessage;
  }

  if (detail && typeof detail === "object") {
    return JSON.stringify(detail);
  }

  return fallbackMessage;
}

async function parseApiResponse<T = unknown>(
  response: Response,
  fallbackMessage: string
): Promise<T | null> {
  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data: unknown = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const errorData =
      data && typeof data === "object"
        ? (data as { detail?: unknown; message?: unknown })
        : {};
    const detail = errorData.detail ?? errorData.message;
    throw new CalendarApiError(
      detailMessage(detail, fallbackMessage),
      response.status,
      detail
    );
  }

  return data as T | null;
}

export async function getGoogleStatus(): Promise<GoogleStatus> {
  const response = await fetch("/api/google/status", {
    headers: authHeaders(),
  });

  const data = await parseApiResponse<GoogleStatus>(
    response,
    "Unable to load Google status"
  );
  if (!data) {
    throw new Error("The Google status response was empty");
  }

  return data;
}

export async function connectGoogleCalendar() {
  const response = await fetch("/api/google/connect", {
    headers: authHeaders(),
  });
  const data = await parseApiResponse<{ authorization_url: string }>(
    response,
    "Unable to start Google connection"
  );
  if (!data) {
    throw new Error("The Google connection response was empty");
  }

  window.location.assign(data.authorization_url);
}

export async function disconnectGoogleCalendar() {
  const response = await fetch("/api/google", {
    method: "DELETE",
    headers: authHeaders(),
  });

  return parseApiResponse(response, "Unable to disconnect Google Calendar");
}

export async function getUpcomingGoogleEvents(params?: { days?: number; limit?: number }) {
  const query = new URLSearchParams();

  if (params?.days) {
    query.set("days", String(params.days));
  }

  if (params?.limit) {
    query.set("limit", String(params.limit));
  }

  const response = await fetch(`/api/google/upcoming?${query}`, {
    headers: authHeaders(),
  });

  return parseApiResponse(response, "Unable to load upcoming Google Calendar events");
}

export async function confirmLeadBooking(leadId: string, payload: LeadBookingPayload) {
  const response = await fetch(`/api/crm/leads/${leadId}/book`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return parseApiResponse(response, "Unable to book lead");
}

export async function getLeadBooking(leadId: string) {
  const response = await fetch(`/api/crm/leads/${leadId}/booking`, {
    headers: authHeaders(),
  });

  return parseApiResponse(response, "Unable to load lead booking");
}

export async function rescheduleLeadBooking(leadId: string, payload: LeadBookingPayload) {
  const response = await fetch(`/api/crm/leads/${leadId}/booking`, {
    method: "PATCH",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return parseApiResponse(response, "Unable to reschedule lead booking");
}

export async function cancelLeadBooking(leadId: string) {
  const response = await fetch(`/api/crm/leads/${leadId}/booking`, {
    method: "DELETE",
    headers: authHeaders(),
  });

  return parseApiResponse(response, "Unable to cancel lead booking");
}

export async function getBookingAvailability(params: {
  orgIdentifier?: string;
  start_time: string;
  end_time: string;
  timezone?: string;
}): Promise<BookingAvailability> {
  const query = new URLSearchParams({
    start_time: params.start_time,
    end_time: params.end_time,
    timezone: params.timezone ?? DEFAULT_TIMEZONE,
  });

  const response = await fetch(
    `/api/crm/public/${encodeURIComponent(params.orgIdentifier ?? orgIdentifier())}/availability?${query}`
  );

  const data = await parseApiResponse<BookingAvailability>(
    response,
    "Unable to load availability"
  );
  if (!data) {
    throw new Error("The availability response was empty");
  }

  return data;
}

export async function getPublicSlots(
  date: string,
  org = orgIdentifier()
): Promise<PublicSlotsResponse> {
  const query = new URLSearchParams({ date });
  const response = await fetch(
    `/api/crm/public/${encodeURIComponent(org)}/slots?${query}`,
    { cache: "no-store" }
  );

  const data = await parseApiResponse<PublicSlotsResponse>(
    response,
    "Unable to load available slots"
  );

  if (!data) {
    throw new Error("The slots response was empty");
  }

  return data;
}

export async function submitLandingLead(payload: LandingLeadPayload, org = orgIdentifier()) {
  const response = await fetch(
    `/api/crm/public/${encodeURIComponent(org)}/leads`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        source: "landing_website",
      }),
    }
  );

  const data = await parseApiResponse(
    response,
    "Unable to submit request"
  );
  if (!data) {
    throw new Error("The lead response was empty");
  }

  return data;
}

export function overlaps(
  slotStart: Date,
  slotEnd: Date,
  busyStart: Date,
  busyEnd: Date
) {
  return slotStart < busyEnd && slotEnd > busyStart;
}
