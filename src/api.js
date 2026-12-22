const isVercelDeployment = typeof window !== "undefined" && window.location.hostname.endsWith(".vercel.app");
const defaultApiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const configuredApiUrl = (isVercelDeployment ? "/api" : defaultApiUrl).replace(/\/+$/, "");
const apiBaseUrl = configuredApiUrl.endsWith("/api") ? configuredApiUrl : `${configuredApiUrl}/api`;

export async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method || "GET",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "include"
    });
  } catch {
    throw new Error(`Cannot reach the server at ${apiBaseUrl}. Check that the API is running and VITE_API_URL is correct.`);
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The API returned an unreadable response.");
  }
  if (!response.ok) {
    throw new Error(result.error || `Request failed with status ${response.status}.`);
  }
  return result;
}
