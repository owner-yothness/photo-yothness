export function GetPosAnyEvent(e: MouseEvent | TouchEvent) {
    return (e as TouchEvent).targetTouches?.[0] || e
}