export class CreateAbort implements AbortController {
    private _controller: AbortController | null;
    private _aborted = false;
    private _listeners: Array<() => void> = [];

    signal: AbortSignal;

    constructor(
        _controller: AbortController | null =
            typeof window !== 'undefined' && window.AbortController /* for IE */
                ? new AbortController()
                : null
    ) {
        this._controller = _controller;

        if (this._controller) {
            this.signal = this._controller.signal;
        } else {
            const self = this;
            this.signal = {
                get aborted() {
                    return self._aborted;
                },
                reason: undefined,
                onabort: null,
                addEventListener(type: string, listener: () => void) {
                    if (type === 'abort') self._listeners.push(listener);
                },
                removeEventListener(type: string, listener: () => void) {
                    if (type === 'abort') {
                        self._listeners = self._listeners.filter(l => l !== listener);
                    }
                },
                dispatchEvent() {
                    return true;
                },
                throwIfAborted() {
                    if (self._aborted) throw new Error('Aborted');
                },
            } as unknown as AbortSignal;
        }
    }

    abort(reason?: any): void {
        if (this._controller) {
            this._controller.abort(reason);
            return;
        }

        if (this._aborted) return;
        this._aborted = true;
        (this.signal as any).reason = reason;

        const onabort = (this.signal as any).onabort;
        if (typeof onabort === 'function') onabort.call(this.signal, { type: 'abort' });

        this._listeners.forEach(listener => listener());
        this._listeners = [];
    }
}