export const BASE_URL = "https://nasugview.website/api/"; // Hosted backend

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  try {
    const response = await fetch(BASE_URL + endpoint, options);
    const text = await response.text(); // raw response for debugging
    console.log("Raw response from server:", text);

    try {
      return JSON.parse(text); // parse JSON
    } catch (jsonError) {
      console.error("JSON parse error:", jsonError);
      return { success: false, message: "Invalid JSON response", raw: text };
    }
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
