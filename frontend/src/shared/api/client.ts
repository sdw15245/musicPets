// API requests carry the in-memory Bearer token. Only the session endpoints (session.ts) send cookies.
import type * as z from 'zod/mini'
import { BACKEND_URL } from './config'
import { HttpError, send, type HttpResponse, type RequestConfig, type RequestOptions } from './http'
import { normalizeError } from './error'
import { useAuthStore } from '../../features/auth/useAuthStore'
import { refreshAccessToken, SessionChangedError } from '../../features/auth/session'
import { loginDestination } from '../../features/auth/loginDestination'

const backend = { baseURL: BACKEND_URL }

/** A response that arrives after a login, logout or account switch belongs to another session and is dropped. */
async function authorized<T>(config: RequestConfig, sessionId = useAuthStore.getState().sessionId, retried = false): Promise<HttpResponse<T>> {
  const { accessToken: token, sessionId: current } = useAuthStore.getState()
  if (current !== sessionId) throw new SessionChangedError()
  const headers = { ...config.headers }
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    const response = await send<T>(backend, { ...config, headers })
    if (useAuthStore.getState().sessionId !== sessionId) throw new SessionChangedError()
    return response
  } catch (error) {
    if (error instanceof SessionChangedError) throw error
    const latest = useAuthStore.getState()
    if (latest.sessionId !== sessionId) throw new SessionChangedError()
    if (!retried && latest.accessToken && error instanceof HttpError && error.response?.status === 401) {
      try {
        // A parallel request may already have replaced the expired token.
        if (token === latest.accessToken) await refreshAccessToken()
        return await authorized<T>(config, sessionId, true)
      } catch (e) {
        if (!(e instanceof SessionChangedError) && e instanceof HttpError && e.response?.status === 401) redirectToLogin()
        throw e
      }
    }
    throw error
  }
}

type ResponseSchema = z.ZodMiniType
type SchemaOptions<S extends ResponseSchema> = RequestOptions & { schema: S }
type MaybeSchemaOptions = RequestOptions & { schema?: ResponseSchema }

/**
 * Every failure (HTTP, network, schema mismatch, session change) rejects as an ApiError.
 * Normalising happens here, outside `authorized`, so its retry still sees the original error types.
 */
async function request(config: RequestConfig, schema?: ResponseSchema) {
  try {
    const response = await authorized(config)
    return schema ? schema.parse(response.data) : response
  } catch (error) {
    throw normalizeError(error)
  }
}

/** With a schema the call resolves to the parsed body; without one, to the raw response (until every caller passes a schema). */
interface ReadCall {
  <S extends ResponseSchema>(url: string, options: SchemaOptions<S>): Promise<z.output<S>>
  (url: string, options?: RequestOptions): Promise<HttpResponse>
}
interface WriteCall {
  <S extends ResponseSchema>(url: string, data: unknown, options: SchemaOptions<S>): Promise<z.output<S>>
  (url: string, data?: unknown, options?: RequestOptions): Promise<HttpResponse>
}

// Overloaded call signatures cannot be checked against one implementation, hence the casts.
export const api = {
  get: ((url: string, { schema, ...options }: MaybeSchemaOptions = {}) => request({ ...options, method: 'GET', url }, schema)) as ReadCall,
  post: ((url: string, data?: unknown, { schema, ...options }: MaybeSchemaOptions = {}) => request({ ...options, method: 'POST', url, data }, schema)) as WriteCall,
  put: ((url: string, data?: unknown, { schema, ...options }: MaybeSchemaOptions = {}) => request({ ...options, method: 'PUT', url, data }, schema)) as WriteCall,
  delete: ((url: string, { schema, ...options }: MaybeSchemaOptions = {}) => request({ ...options, method: 'DELETE', url }, schema)) as ReadCall,
}

function redirectToLogin() {
  if (window.location.pathname !== '/login') {
    const next = loginDestination(window.location.pathname + window.location.search)
    window.location.href = `/login?next=${encodeURIComponent(next)}`
  }
}
