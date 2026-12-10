import { Worker } from 'node:worker_threads'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

/** A long-lived local worker per reader. Module and operation names are supplied by server code. */
export function moduleWorker(module: URL) {
  let worker: Worker | null = null
  let sequence = 0
  const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>()
  function run<T>(method: string, args: unknown[]): Promise<T> {
    if (!worker) {
      const current = new Worker(`
        const { parentPort, workerData } = require('node:worker_threads');
        require(workerData.loader);
        const operations = require(workerData.module);
        parentPort.on('message', async ({ id, method, args }) => {
          try { parentPort.postMessage({ id, value: await operations[method](...args) }); }
          catch (error) {
            // Do not serialize arbitrary thrown objects: readers can hold private source data.
            const message = typeof error === 'string' ? error :
              typeof error?.message === 'string' ? error.message : 'Background read failed. Please retry.';
            parentPort.postMessage({ id, error: { message,
              code: typeof error?.code === 'string' ? error.code : undefined,
              statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : undefined } });
          }
        });
      `, { eval: true, workerData: {
        loader: createRequire(import.meta.url).resolve('tsx/cjs'),
        module: fileURLToPath(module),
      } })
      worker = current
      current.on('message', ({ id, value, error }) => {
        const call = pending.get(id)
        pending.delete(id)
        if (error) call?.reject(Object.assign(new Error(error.message), error))
        else call?.resolve(value)
        if (!pending.size) current.unref()
      })
      const fail = (error: Error) => {
        if (worker !== current) return
        worker = null
        for (const call of pending.values()) call.reject(error)
        pending.clear()
        void current.terminate()
      }
      current.on('error', fail)
      current.on('exit', (code) => fail(new Error(`Background reader stopped (${code}). Please retry.`)))
    }
    const active = worker
    return new Promise<T>((resolve, reject) => {
      const id = ++sequence
      pending.set(id, { resolve, reject })
      active.ref()
      try { active.postMessage({ id, method, args }) }
      catch (error) {
        pending.delete(id)
        if (!pending.size) active.unref()
        reject(error)
      }
    })
  }
  return run
}
