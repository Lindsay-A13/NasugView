// app/utils/api.ts

export const BASE_URL = "https://nasugview.website/api/"; // Hosted backend

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  try {
    const url = BASE_URL + endpoint;
    console.log("🔗 Calling:", url);

    const response = await fetch(url, options);
    const text = await response.text();
    console.log("Raw response from server:", text);

    const trimmed = text.trim();

    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
      return { success: false, message: "Non-JSON response from server", raw: text };
    }

    return JSON.parse(trimmed);
  } catch (error) {
    console.error("API Fetch Error:", error);
    return { success: false, message: "Network error" };
  }
};

// ===== USER LOGIN =====
export const loginUser = async (username: string, password: string) => {
  return apiFetch("login.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
};

// ===== EVENTS TYPES =====
export interface AppEvent {
  event_id: number;
  title: string;
  date?: string;
  start_at?: string;
  end_at?: string;
  venue?: string;
  category?: string;
  mode?: string;
  meeting_link?: string;
  remark?: string;
  status?: string;
  resource_speaker?: string;
  formURL?: string;
  form_url?: string;
  registration_url?: string;
  [key: string]: any;
}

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
  signup_id?: number | null;
}

// ===== EVENTS API =====
export const fetchEvents = async (): Promise<{
  success: boolean;
  message?: string;
  data: AppEvent[];
}> => {
  const json = (await apiFetch("get_events.php")) as any;
  const list = (json?.data || json?.events || []) as AppEvent[];
  return {
    success: json?.success ?? true,
    message: json?.message,
    data: Array.isArray(list) ? list : [],
  };
};

export const fetchRegistrationOptions = async (): Promise<{
  success: boolean;
  message?: string;
  ecommerce: string[];
}> => {
  const json = (await apiFetch("get_registration_options.php")) as any;
  if (!json || (json as any).raw) {
    return {
      success: false,
      message: (json as any)?.message || "Failed to load registration options",
      ecommerce: [],
    };
  }
  const optWrapper = json?.options;
  return {
    success: json.success ?? true,
    message: json.message,
    ecommerce: Array.isArray(optWrapper?.ecommerce) ? optWrapper.ecommerce : [],
  };
};

// ===== REGISTER EVENT =====
export const registerEvent = async (
  payload: EventRegistrationPayload
): Promise<any> => {
  console.log("📝 Submitting registration payload:", payload);

  const json = (await apiFetch("registerevent.php", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })) as any;

  if (!json || json.raw) {
    console.log("❌ Non-JSON server response:", json?.raw);
    return {
      success: false,
      message: json?.message || "Server returned invalid response.",
      raw: json?.raw,
    };
  }

  return {
    success: json?.success ?? false,
    message: json?.message ?? "",
    ...json,
  };
};
