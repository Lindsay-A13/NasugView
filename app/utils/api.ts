// app/utils/api.ts

export const BASE_URL = "https://nasugview.website/api/"; // Hosted backend

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  try {
    const url = BASE_URL + endpoint;
    console.log("🔗 Calling:", url);

    const response = await fetch(url, options);
    const text = await response.text(); // raw response for debugging
    console.log("Raw response from server:", text);

    const trimmed = text.trim();

    // ✅ If response does not look like JSON (e.g. 404 HTML page, blank),
    //    just return a safe object, huwag nang mag-JSON.parse
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
      return {
        success: false,
        message: "Non-JSON response from server",
        raw: text,
      };
    }

    // ✅ Safe to parse as JSON
    return JSON.parse(trimmed);
  } catch (error) {
    console.error("API Fetch Error:", error);
    return { success: false, message: "Network error" };
  }
};

// Use JSON payload instead of FormData for simpler PHP handling
export const loginUser = async (username: string, password: string) => {
  return apiFetch("login.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  });
};

//
// ===== TYPES FOR EVENTS / REGISTRATION =====
//

// Event object used in BusinessCalendar & EventCalendar
export interface AppEvent {
  event_id: number;
  title: string;

  // dates / times (adjust to match your backend)
  date?: string;       // e.g. "2025-11-28" (we derive this in PHP)
  start_at?: string;   // e.g. "2025-11-28 09:00:00"
  end_at?: string;     // e.g. "2025-11-28 11:00:00"

  venue?: string;
  category?: string;
  mode?: string;
  meeting_link?: string;
  remark?: string;
  status?: string;

  // optional extras
  resource_speaker?: string;
  formURL?: string;
  form_url?: string;
  registration_url?: string;

  // allow other fields from backend
  [key: string]: any;
}

// Payload sent from BusinessCalendar / EventCalendar registration form
export interface EventRegistrationPayload {
  event_id: number | string;
  event_title: string;
  event_date?: string | null;
  event_time?: string | null;

  email: string;
  full_name: string;
  invited_by: string;
  sex: string;
  age: string;
  social_class: string;
  ofw: string;
  residence: string;
  business_name: string;
  business_address: string;
  designation: string;
  designation_other?: string;
  contact_number: string;
  ecommerce: string;
  ecommerce_other?: string;
  questions?: string;
}

// internal response helpers (types only, no runtime code)
type EventsApiResponse = {
  success?: boolean;
  message?: string;
  data?: AppEvent[];
  events?: AppEvent[];
};

type RegistrationOptionsResponse = {
  success?: boolean;
  message?: string;
  // NEW: your PHP returns { success, options: { sex, social_class, ofw, ecommerce, designation } }
  options?: {
    sex?: string[];
    social_class?: string[];
    ofw?: string[];
    ecommerce?: string[];
    designation?: string[];
    [key: string]: any;
  };
};

type GenericApiResponse = {
  success?: boolean;
  message?: string;
  raw?: string; // when apiFetch detected non-JSON
  [key: string]: any;
};

//
// ===== EVENTS API FUNCTIONS =====
//

// 🔹 Fetch events for both BusinessCalendar & EventCalendar
export const fetchEvents = async (): Promise<{
  success: boolean;
  message?: string;
  data: AppEvent[];
}> => {
  const json = (await apiFetch("get_events.php")) as EventsApiResponse;

  const list = (json?.data || json?.events || []) as AppEvent[];
  return {
    success: json?.success ?? true,
    message: json?.message,
    data: Array.isArray(list) ? list : [],
  };
};

// 🔹 Fetch registration options (ecommerce list, etc.)
export const fetchRegistrationOptions = async (): Promise<{
  success: boolean;
  message?: string;
  ecommerce: string[];
}> => {
  const json = (await apiFetch(
    "get_registration_options.php"
  )) as RegistrationOptionsResponse | GenericApiResponse;

  // If endpoint not JSON / failed, just return empty list (use defaults in component)
  if (!json || (json as GenericApiResponse).raw) {
    return {
      success: false,
      message: (json as GenericApiResponse)?.message ?? "Failed to load registration options",
      ecommerce: [],
    };
  }

  // Your PHP response: { success: true, options: { ecommerce: [...] } }
  const optWrapper = (json as RegistrationOptionsResponse).options;
  const ecommerce =
    optWrapper?.ecommerce ?? [];

  return {
    success: (json as RegistrationOptionsResponse).success ?? true,
    message: (json as RegistrationOptionsResponse).message,
    ecommerce: Array.isArray(ecommerce) ? ecommerce : [],
  };
};

export const submitEventRegistration = async (
  payload: EventRegistrationPayload
): Promise<GenericApiResponse> => {
  const json = (await apiFetch("save_event_registration.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })) as GenericApiResponse;

  if (!json || json.raw) {
    return {
      success: false,
      message: json?.message || "Server returned invalid response for registration.",
    };
  }

  return {
    success: json?.success ?? false,
    message: json?.message ?? "",
    ...json,
  };
};
