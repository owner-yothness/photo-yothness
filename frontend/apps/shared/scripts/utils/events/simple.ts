import { Dispose } from "../../core/dispose"

export const listen = <T, U extends Event, F extends (ev: U) => void>(el: { removeEventListener: (key: T, fn: F) => void, addEventListener: (key: T, fn: F) => void }, key: T, fn: F, disp?: Dispose, once?: true) => {

    if (once) {
        const bfn = fn as any
        fn = function (this: any, ...aruments: any[]) {
            unlisten(el as any, key, fn as any)
            return bfn.apply(this, aruments)
        } as F
    }

    el.addEventListener(key, fn)
    if (disp) {
        disp._add(() => el.removeEventListener(key, fn))
    }
    return fn
}
export const unlisten = <T, U extends Event, F extends (ev: U) => void>(el: { removeEventListener: (key: T, fn: F) => void, addEventListener: (key: T, fn: F) => void }, key: T, fn: F) => {
    el.removeEventListener(key, fn)
    return [key, fn]
}