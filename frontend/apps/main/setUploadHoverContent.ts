
import { createElement } from "../shared/scripts/utils/document/create";
import { listen } from "../shared/scripts/utils/events/simple";

type UploadChange = (file: File, overlayPreviaImageOnDraging?: HTMLImageElement) => void;

type UploadInfo = {
    _input?: HTMLInputElement;
    _click?: (ev: Event) => void;
    _stop?: (ev: Event) => void;
    _dragenter?: (ev: DragEvent) => void;
    _dragover?: (ev: DragEvent) => void;
    _dragleave?: (ev: DragEvent) => void;
    _drop?: (ev: DragEvent) => void;
    _change?: (ev: Event) => void;
    _objectURL?: string;
};


export function setUploadHoverContent(
    el: HTMLElement,
    useDrop = false,
    overlayPreviaImageOnDraging: null | HTMLImageElement,
    chenge: null | UploadChange,
    dropLabel: string
) {
    el.role = "button"
    el.tabIndex = 0
    el.ariaLabel = dropLabel || ""
    el.setAttribute("aria-dropeffect", "copy")
    const info: UploadInfo = {};
    if (!info._input) {
        info._input = createElement("input", {
            accept: "image/*",
            type: "file"
        });

        info._input.hidden = true;
    }

    const input = info._input;

    const updatePreview = (file: File) => {
        if (!overlayPreviaImageOnDraging) return;

        if (info._objectURL) {
            URL.revokeObjectURL(info._objectURL);
        }

        info._objectURL = URL.createObjectURL(file);

        overlayPreviaImageOnDraging.src = info._objectURL;
        overlayPreviaImageOnDraging.style.opacity = "1";
    };

    const handleFile = (file?: File | null) => {
        if (!file || !file.type.startsWith("image/")) return;

        updatePreview(file);
        chenge?.(file, overlayPreviaImageOnDraging!);
    };

    const removeDragging = () => {
        el.classList.remove("draging");
    };

    info._click = () => {
        input.click();
    };

    info._change = () => {
        handleFile(input.files?.[input.files.length - 1]);
        input.value = "";
    };

    info._dragenter = (e) => {
        e.preventDefault();

        el.classList.add("draging");

        const file = e.dataTransfer?.files?.[0];

        if (file?.type.startsWith("image/")) {
            updatePreview(file);
        }
    };

    info._dragover = (e) => {
        e.preventDefault();
        el.classList.add("draging");
    };

    info._dragleave = (e) => {
        const related = e.relatedTarget;

        if (related instanceof Node && el.contains(related)) {
            return;
        }

        removeDragging();
    };

    info._drop = (e) => {
        e.preventDefault();

        removeDragging();

        const file = e.dataTransfer?.files?.[0];

        handleFile(file);
    };

    info._stop = (e) => {
        e.preventDefault();
    };

    listen(input, "change", info._change);

    listen(el, "click", info._click);

    if (useDrop) {
        listen(el, "dragenter", info._dragenter as any);
        listen(el, "dragover", info._dragover as any);
        listen(el, "dragleave", info._dragleave as any);
        listen(el, "drop", info._drop as any);
    }

    return el;
}
