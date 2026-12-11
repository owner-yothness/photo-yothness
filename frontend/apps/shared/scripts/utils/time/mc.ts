if (!Promise.resolve) {
    Promise.resolve = <T>() => {
        return new Promise<T>((a) => a(null as T))
    }
}
export const readyResolve = Promise.resolve();