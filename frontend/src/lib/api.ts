import type { FieldError } from './types'

/** An error from the API: field errors (422), a missing record (404) or a blocked change (409). */
export class ApiError extends Error {
  status: number
  fieldErrors: FieldError[]
  detail: unknown

  constructor(status: number, message: string, fieldErrors: FieldError[] = [], detail?: unknown) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
    this.detail = detail
  }
}

const CONNECTION_MESSAGE = {
  read: "Couldn't load. Check your connection to the app and try again.",
  write: "Couldn't save. Check your connection to the app and try again.",
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const kind = method === 'GET' ? 'read' : 'write'
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, CONNECTION_MESSAGE[kind])
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (response.ok) return data as T

  const detail = data?.detail
  if (Array.isArray(detail)) {
    throw new ApiError(response.status, detail[0]?.message ?? 'Check the form.', detail)
  }
  if (typeof detail === 'string') throw new ApiError(response.status, detail)
  if (detail && typeof detail.message === 'string') {
    throw new ApiError(response.status, detail.message, [], detail)
  }
  throw new ApiError(response.status, CONNECTION_MESSAGE[kind])
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

/** Builds "path?a=1&b=2", skipping empty values and repeating arrays. */
export function withQuery(path: string, params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) value.forEach((v) => search.append(key, String(v)))
    else search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `${path}?${query}` : path
}
