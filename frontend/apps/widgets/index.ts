
import { setProp } from "../shared/scripts/utils/object/set-props"
import { allEventForServerSizeRender, InicializeServerSizeRenderElement, refServerSizeRenderElement } from "../shared/scripts/utils/ssr/resolve"
import "./index.scss"


allEventForServerSizeRender.$aa = () => refServerSizeRenderElement["mUs"].setAttribute("aria-expanded", String(document.body.toggleAttribute("opened-accounts")))
allEventForServerSizeRender.$ab = () => window.top?.postMessage({ type: "pushMensage", message: "CLOSE" }, "*");


const isTop = window.self === window.top;


const show = () => void 0

setProp("yoth.v2", () => {
    InicializeServerSizeRenderElement()
    if (isTop) {
        refServerSizeRenderElement["cls"].hidden = true
        show()
    }
})



const TIME_START_FISRT_RUN = Date.now();
window.addEventListener("message", ({ data }) => {
    if (data) {
        if (data.type === "VISIBLE" && data.isHidden === false) show()
        if (data.type === "VISIBLE" && data.isHidden === true) {
            Date.now() - TIME_START_FISRT_RUN > 600_000 && document.location.reload()
        }
    }
});
