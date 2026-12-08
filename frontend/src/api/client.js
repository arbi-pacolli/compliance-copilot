const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error(`Unable to connect to the API at ${BASE_URL}.`);
  }

  if (!response.ok) {
    let detail;

    try {
      const body = await response.json();
      detail =
        typeof body.detail === "string"
          ? body.detail
          : body.detail
            ? JSON.stringify(body.detail)
            : "";
    } catch {
      detail = "";
    }

    throw new Error(detail || `API request failed (${response.status}).`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export function getCases() {
  return request("/cases/");
}

export function getCase(caseId) {
  return request(`/cases/${encodeURIComponent(caseId)}`);
}

export function createCase(payload) {
  return request("/cases/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCase(caseId, payload) {
  return request(`/cases/${encodeURIComponent(caseId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteCase(caseId) {
  return request(`/cases/${encodeURIComponent(caseId)}`, {
    method: "DELETE",
  });
}

export function getDashboardSummary() {
  return request("/dashboard/summary");
}
