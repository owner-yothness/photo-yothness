export function createSvg(data: Partial<Record<"_path"|"_fill", string>>[], viewBox = "0 0 24 24") {
    const q = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    q.setAttribute("viewBox", viewBox)
    for (const element of data) {
        if (element._path) {
            const x = document.createElementNS("http://www.w3.org/2000/svg", "path")
            q.appendChild(x)
            x.setAttribute("d", element._path)
            x.setAttribute("fill", element._fill || "inherit")
        }
    }
    return q
}