export function PushState(url: string, data: object) {
    try {
        window.history.pushState(data, document.title, url)
    } catch (error) {
        document.location.href = url + "#" + btoa(encodeURIComponent(JSON.stringify(data)))
    }
}