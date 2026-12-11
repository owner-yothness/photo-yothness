export class SuperEventTarget implements EventTarget {
    private readonly _event = new EventTarget;
    constructor() {
        this.addEventListener = this._event.addEventListener.bind(this._event)
        this.dispatchEvent = this._event.dispatchEvent.bind(this._event)
        this.removeEventListener = this._event.removeEventListener.bind(this._event)
    }
    addEventListener!: (type: string, callback: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions | boolean) => void;
    dispatchEvent!: (event: Event) => boolean;
    removeEventListener!: (type: string, callback: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean) => void;
}