export const BASE_URL = "https://nasugview.website/api/";  // MUST end with /

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  try {
    const response = await fetch(BASE_URL + endpoint, options);
    return await response.json();
  } catch (error) {
    console.error("API Fetch Error:", error);
    return { success: false, message: "Network error" };
  }
};

export const loginUser = async (username: string, password: string) => {
  return apiFetch("login.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
};
