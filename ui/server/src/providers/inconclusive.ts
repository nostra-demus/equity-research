export const CHECK_INCONCLUSIVE = 'PROVIDER_CHECK_INCONCLUSIVE'

/**
 * A provider check that was cut off (it ran out of time, or was killed) says nothing about the provider. Launch
 * stays closed, but the provider must never be reported as missing, signed out or definitively unavailable.
 */
export function checkInconclusive(what: string): Error {
  return Object.assign(
    new Error(`${what} did not finish in time on this machine. It will be checked again.`),
    { code: CHECK_INCONCLUSIVE },
  )
}

export const isCheckInconclusive = (error: unknown): boolean => (error as any)?.code === CHECK_INCONCLUSIVE

/** True for a child process that never got to give its own answer. */
export const wasCutOff = (result: { timedOut?: boolean; isTerminated?: boolean; signal?: unknown }): boolean =>
  result.timedOut === true || result.isTerminated === true || !!result.signal

/** One slow moment must not refuse a run: a check that was cut off is made once more before anyone is told no. */
export async function askAgainIfInconclusive<T>(check: () => Promise<T>): Promise<T> {
  try {
    return await check()
  } catch (error) {
    if (!isCheckInconclusive(error)) throw error
    return await check()
  }
}
