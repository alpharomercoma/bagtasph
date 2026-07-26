export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(`${status} ${code}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError("NETWORK", 0);
  }
  if (!res.ok) {
    let code = "UNKNOWN";
    try {
      code = ((await res.json()) as { code?: string }).code ?? "UNKNOWN";
    } catch {
      // non-JSON error body
    }
    throw new ApiError(code, res.status);
  }
  return (await res.json()) as T;
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
