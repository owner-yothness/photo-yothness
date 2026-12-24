import type { CreateScreenData } from "../../types"
import { createElement } from "../../shared/scripts/utils/document/create"
import { listen } from "../../shared/scripts/utils/events/simple"

export function CreateFunctionDrag(host: HTMLDivElement, data: CreateScreenData, back: Function, next: (canva: HTMLCanvasElement) => void) {
    return (file: File, img?: HTMLImageElement) => {
        while (host.firstChild) {
            host.firstChild.remove()
        }

        document.documentElement.setAttribute("upload-edit", "")

        const canvas = createElement("canvas")

        try {
            const ctx = canvas.getContext("2d")!

            let is = true

            let scale = 1
            let minScale = 1
            let maxScale = 5

            let x = 0
            let y = 0

            let dragging = false
            let moved = false

            let startX = 0
            let startY = 0
            let lastX = 0
            let lastY = 0

            const pointerDown = (e: PointerEvent) => {
                if (!is) return

                dragging = true

                moved = false

                startX = e.clientX
                startY = e.clientY

                lastX = x
                lastY = y

                canvas.setPointerCapture(e.pointerId)
            }

            const pointerMove = (e: PointerEvent) => {
                if (!dragging || !is) return

                const dx = e.clientX - startX
                const dy = e.clientY - startY

                if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                    moved = true
                }

                if (!moved) return

                x = lastX + dx * (canvas.width / canvas.clientWidth)
                y = lastY + dy * (canvas.height / canvas.clientHeight)

                draw()
            }

            const pointerUp = () => {
                dragging = false
            }

            const click = () => {
                if (moved) {
                    moved = false
                    return
                }

                is = !is

                scale = 1
                x = 0
                y = 0

                draw()
            }

            const clamp = (value: number, min: number, max: number) =>
                Math.max(min, Math.min(max, value))

            const draw = () => {
                if (!img) return

                canvas.width = canvas.height = Math.max(
                    img.naturalWidth,
                    img.naturalHeight
                )

                const drow = () => {
                    ctx.clearRect(0, 0, canvas.width, canvas.height)

                    if (is) {
                        // COVER
                        const baseScale = Math.max(
                            canvas.width / img.naturalWidth,
                            canvas.height / img.naturalHeight
                        )

                        minScale = baseScale
                        maxScale = baseScale * 5

                        scale = clamp(scale || minScale, minScale, maxScale)

                        const width = img.naturalWidth * scale
                        const height = img.naturalHeight * scale

                        x = clamp(x, canvas.width - width, 0)
                        y = clamp(y, canvas.height - height, 0)

                        ctx.drawImage(img, x, y, width, height)

                    } else {
                        // CONTAIN
                        const containScale = Math.min(
                            canvas.width / img.naturalWidth,
                            canvas.height / img.naturalHeight
                        )

                        const width = img.naturalWidth * containScale
                        const height = img.naturalHeight * containScale

                        const cx = (canvas.width - width) / 2
                        const cy = (canvas.height - height) / 2

                        const blur = canvas.height / 16

                        ctx.save()
                        ctx.filter = `blur(${blur}px)`

                        ctx.drawImage(
                            img,
                            -blur * 2,
                            -blur * 2,
                            canvas.width + blur * 4,
                            canvas.height + blur * 4
                        )

                        ctx.restore()

                        ctx.drawImage(img, cx, cy, width, height)
                    }
                }

                drow()
            }

            // DRAG


            // ZOOM
            const wheel = (e: WheelEvent) => {
                if (!is) return

                e.preventDefault()

                const rect = canvas.getBoundingClientRect()

                const mouseX = (e.clientX - rect.left) * (canvas.width / rect.width)
                const mouseY = (e.clientY - rect.top) * (canvas.height / rect.height)

                const oldScale = scale

                scale = clamp(
                    scale * (e.deltaY < 0 ? 1.1 : 0.9),
                    minScale,
                    maxScale
                )

                const ratio = scale / oldScale

                x = mouseX - (mouseX - x) * ratio
                y = mouseY - (mouseY - y) * ratio

                draw()
            }

            listen(canvas, "pointerdown", pointerDown as any)
            listen(canvas, "pointermove", pointerMove as any)
            listen(canvas, "pointerup", pointerUp)
            listen(canvas, "pointercancel", pointerUp)
            listen(canvas, "wheel", wheel as any, undefined, undefined, { passive: false })

            // ALTERAR COVER / CONTAIN
            listen(canvas, "click", click)
            if (!img) return
            if (img.complete) {
                draw()
            } else {
                listen(img, "load", draw)
            }

            createElement(
                "div",
                {
                    className: "UiCanvasHost ED"
                },
                [
                    createElement("button", {
                        className: "UiCanvasBack",
                        ariaLabel: data[2][2]
                    }, [
                        createElement("i", { textContent: "arrow_back" }),
                        document.createTextNode(data[2][2])
                    ],
                        {
                            click: back as () => void
                        }),
                    createElement("button", {
                        className: "UiCanvasNext",
                        ariaLabel: data[2][2]
                    }, [
                        createElement("i", { textContent: "\ue255" }),
                        document.createTextNode(data[2][3])
                    ],
                        {
                            click: () => next(canvas)
                        }),
                    canvas],
                undefined,
                host
            )

        } catch (error) {
            img && host.appendChild(img)
        }
    }
}