type HostCallbackApi = {
  success?: (result: unknown) => void
  fail?: (error: unknown) => void
  complete?: (result: unknown) => void
}

export function isFunction(value: unknown): value is (...args: never[]) => unknown {
  return typeof value === 'function'
}

export function asHostMethod(
  value: unknown,
): ((options: Record<string, unknown>) => unknown) | undefined {
  return typeof value === 'function' ? (value as (options: Record<string, unknown>) => unknown) : undefined
}

export function invokeHostApi<T>(
  method: ((options: Record<string, unknown>) => unknown) | undefined,
  payload: Record<string, unknown> = {},
): Promise<T> {
  if (!isFunction(method)) {
    return Promise.reject(new Error('host api missing'))
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const succeed = (result: unknown) => {
      if (!settled) {
        settled = true
        resolve(result as T)
      }
    }
    const fail = (error: unknown) => {
      if (!settled) {
        settled = true
        reject(error)
      }
    }
    try {
      const returned = method({
        ...payload,
        success: succeed,
        fail,
      } satisfies HostCallbackApi & Record<string, unknown>)
      if (returned && typeof (returned as Promise<T>).then === 'function') {
        void (returned as Promise<T>).then(succeed, fail)
      }
    } catch (error) {
      fail(error)
    }
  })
}
