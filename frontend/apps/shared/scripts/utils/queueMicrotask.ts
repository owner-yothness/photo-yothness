export const promiseResolved = Promise.resolve()
export const queueMicrotask = window.queueMicrotask || ((e: VoidFunction) => promiseResolved.then(e))