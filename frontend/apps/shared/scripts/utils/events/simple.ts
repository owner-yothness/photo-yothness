import { Dispose } from "../../core/dispose"

export const listen = <T, U extends Event, F extends (ev: U) => void>(el: { removeEventListener: (key: T, fn: F, d: any) => void, addEventListener: (key: T, fn: F, d: any) => void }, key: T, fn: F, disp?: Dispose, once?: boolean, options?: boolean | AddEventListenerOptions) => {

    if (once) {
        const bfn = fn as any
        fn = function (this: any, ...aruments: any[]) {
            unlisten(el as any, key, fn as any)
            return bfn.apply(this, aruments)
        } as F
    }

    el.addEventListener(key, fn, options)
    if (disp) {
        disp._add(() => el.removeEventListener(key, fn, options))
    }
    return fn
}
export const unlisten = <T, U extends Event, F extends (ev: U) => void>(el: { removeEventListener: (key: T, fn: F, d: any) => void, addEventListener: (key: T, fn: F, d: any) => void }, key: T, fn: F, options?: boolean | AddEventListenerOptions) => {
    el.removeEventListener(key, fn, options)
    return [key, fn]
}