import { moduleWorker } from '../../module-worker'

// Synchronous repository writers must never wait on a lease held by their own event loop.
export const runDiscoveryInWorker = moduleWorker(new URL('./ideas-workspace.ts', import.meta.url))
