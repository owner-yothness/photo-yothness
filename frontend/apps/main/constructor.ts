import type { DataPageRenderApplication } from "../../../backend/types"
import { createElement } from "../shared/scripts/utils/document/create";
import { querySelector, querySelectorAll } from "../shared/scripts/utils/document/selector";
import { listen, unlisten } from "../shared/scripts/utils/events/simple";
import { allEventForServerSizeRender, InicializeServerSizeRenderElement, refServerSizeRenderElement } from "../shared/scripts/utils/ssr/resolve";
import { RequestXmlSecure } from "../shared/services/https/secure.fetch";
import { closeCaseOpen, OpenCanvas } from "./canvas";
import { app } from "./conf";

export function L(e: Event, el: HTMLAnchorElement) {
    if (location.origin !== el.origin) return;
    el.pathname !== location.pathname && window.history.pushState({ url: el.href }, document.title, el.href);
    e.preventDefault();
    update();
}





const next = [...querySelectorAll<HTMLAnchorElement>("a")].filter(a => a.origin == location.origin);

InicializeServerSizeRenderElement()
const URL_MAST = new URL(location.href);
URL_MAST.searchParams.set("hl", app[0])
allEventForServerSizeRender.fa = (e: Event) => {
    const form = refServerSizeRenderElement.fe as unknown as HTMLFormElement;
    if (!form.querySelector("input")?.value.trim()) return e.preventDefault();
    const params = new URLSearchParams();

    new FormData(form).forEach((value, key) => params.append(key, String(value)));

    const url = `${form.action}?${params.toString()}`;
    ("/search" !== location.search || location.search !== location.search) && window.history.pushState({ url }, document.title, url);
    e.preventDefault()
    update();
}
let abort: AbortController = null!
const update = (sk?: boolean) => {
    try {
        abort && abort.abort()
    } catch { }

    for (const element of next) {
        element.toggleAttribute("selected", location.pathname == element.pathname);
    }
    if (sk) {
        document.body.setAttribute("path", location.pathname);
        for (const element of next) {
            element.toggleAttribute("selected", location.pathname == element.pathname);
        }

        return
    }
    abort = window.AbortController && new AbortController;
    URL_MAST.searchParams.set("cl", "1")
    URL_MAST.searchParams.set("path", location.pathname)
    const requestXmlSecure = new RequestXmlSecure(URL_MAST.href, {
        _credentials: "include",
        _headers: [],
        _method: "POST",
        _signal: abort && abort.signal,
        _cache: "no-store"
    })
    requestXmlSecure._xml.responseType = "text"
    document.body.toggleAttribute("loading", true)
    querySelector<HTMLElement>(":focus")?.blur?.()
    const data = new URLSearchParams(location.search);
    data.set("t", app[1][0])
    data.set("p", app[1][1])

    requestXmlSecure._send(data.toString(), (data) => {


        document.body.toggleAttribute("loading", false)
        data = JSON.parse("[" + data.slice(5) + "]");

        const info = data[1] as Array<[string, string | number]>;

        data = JSON.parse(data[0]) as DataPageRenderApplication




        data?.[7]?.[0] && (document.title = data[7][0])
        Render(refServerSizeRenderElement.pma, data)
        for (const element of info) {
            URL_MAST.searchParams.set(element[0], String(element[1]))
        }
    })
};
URL_MAST.pathname = "_/Run/Application";
update(true);
for (const element of next) {
    listen(element, "click", (e) => L(e, element));
}
listen(window, "popstate", () => {
    update();
});
Render(refServerSizeRenderElement.pma, JSON.parse(refServerSizeRenderElement.pma.getAttribute("jsdata") || "[]"))





function DataFeed(el: HTMLElement, data: DataPageRenderApplication["2"]) {
    for (const element of data || []) {
        if (element[0] === 0) {
            const elC = createElement("div")
            const scrollFn = () => {
                if (elC && elC.parentElement && elC.parentElement.parentElement) {
                    E.toggleAttribute("left-scroll", elC.scrollLeft > .1)
                    E.toggleAttribute(
                        "right-scroll",
                        ((elC.scrollWidth - elC.scrollLeft) - elC.clientWidth) > 1
                    );
                }
            }
            const E = createElement("div", {
                className: "UIGridRow"
            }, [
                createElement("a", { className: "title", href: element[3], textContent: element[1] }, [], { click: L }),
                elC
            ], {
                scroll: scrollFn,
                scrolled: scrollFn,
            })
            E.appendChild(createElement("button", { className: "UIGridRowBL", ariaLabel: "Scroll to Left" }, [createElement("i", { textContent: "\ue5cb" })], { click: () => (elC.scrollBy({ left: -200, behavior: "smooth" }), setTimeout(scrollFn, 320)) }))
            DataFeed(elC, element[2])
            E.appendChild(createElement("button", { className: "UIGridRowBR", ariaLabel: "Scroll to Right" }, [createElement("i", { textContent: "\ue5cc" })], { click: () => (elC.scrollBy({ left: 200, behavior: "smooth" }), setTimeout(scrollFn, 320)) }))

            el.appendChild(E)
            listen(window, "resize", scrollFn)
            Promise.resolve().then(scrollFn)
        } else if (element[0] == 1) {
            el.appendChild(createElement("a", {
                href: element[2],
                className: "PostContent"
            }, [
                createElement("img", {
                    src: element[1]
                })
            ],
                {
                    click: L
                }
            ))

        } else if (element[0] == 4) {
            el.appendChild(createElement("a", {
                href: element[2],
                className: "SearchUser"
            }, [
                createElement("div", {
                    className: "SearchUserImg"

                }, [
                    createElement("img", {
                        src: element[1]
                    }),
                ]),
                createElement("div", {

                }, [
                    createElement("h3", {
                        textContent: element[4] || ""
                    }),
                    createElement("span", {
                        textContent: element[5] || ""
                    }),
                ])
            ],
                {
                    click: L
                }
            ))
        }
    }
}

export async function Render(el: HTMLElement, data: DataPageRenderApplication | null) {
    const is = el.hasAttribute("ssr");
    el.removeAttribute("ssr");

    try {
        is || el?.getAnimations()[0]?.cancel()
        is || await el?.animate([
            { transform: "translateY(0)" },
            { transform: "translateY(16px)", opacity: "0" },
        ], {
            duration: 300,
            iterations: 1,
            easing: "ease-in"

        }).finished
        el.dispatchEvent(new Event("reset"))
    } catch (error) {

    }
    while (el.firstChild) {
        el.firstChild.remove()
    }
    if (!data || !el.parentElement) {
        return;
    }
    const parent = el.parentElement
    parent.removeChild(el)

    document.body.setAttribute("path", location.pathname);
    for (const element of next) {
        element.toggleAttribute("selected", location.pathname == element.pathname);
    }

    if (location.pathname == "/create") {
        OpenCanvas()
    } else closeCaseOpen()


    if (data[3]) {
        el.appendChild(createElement("div", {
            className: "UiHeaderUser"
        },
            [
                createElement("div", {
                    className: "RowUser" + (data[3][0][4] ? " BigRow" : ""),
                },
                    [
                        createElement("a", {
                            className: "profile" + (data[3][0][4] ? " Big" : ""),
                            ...(data[3][0][2] ? { href: data[3][0][2] } : {})
                        }, [

                            createElement("img", {
                                src: data[3][0][0],
                                alt: data[3][0][1]
                            }),
                        ],
                            {
                                click: L
                            }),
                        createElement("div",
                            {},
                            [
                                createElement("h1", { textContent: data[3][1][0] }),
                                createElement("div",
                                    {},
                                    data[3][1][1].map(e => createElement("span", {}, [
                                        createElement("i", { textContent: e[2] }),
                                        createElement("span", { textContent: e[0] })
                                    ]))
                                ),
                                createElement("div",
                                    {},
                                    data[3][2].map(e => createElement(e[4][0] == 0 ? "a" : "button", {
                                        className: "UiButton StyleButton" + (e[1]),
                                        // @ts-ignore
                                        href: e[4][1]
                                    }, [
                                        createElement("i", { textContent: e[2] || "" }),
                                        createElement("span", { textContent: e[0] }),
                                        createElement("i", { textContent: e[3] || "" }),
                                    ],
                                        {
                                            // @ts-ignore
                                            click: (e[4][0] == 0 ? L : () => void 0) as any
                                        }))
                                ),
                            ]
                        ),
                    ]
                ),
                createElement("div",
                    { className: "x0001" },
                    data[3][3]?.map(e => {

                        const T = createElement("a", { href: e[1] }, [
                            createElement("i", { textContent: e[2] || "" }),
                            createElement("span", { textContent: e[0] }),
                        ],
                            {
                                click: L
                            }
                        )
                        T.toggleAttribute("selected", location.pathname === T.pathname)
                        return T
                    })
                )
            ]
        ))
    }
    if (data[1]) {
        el.appendChild(createElement("div", {
            className: "UiHeaderProto"
        },
            [
                createElement("i", { textContent: data[1][2] }),
                createElement("h2", { textContent: data[1][0] }),
                createElement("span", { textContent: data[1][1] }),
                createElement("div", { className: "ActionRow" }, data[1][3]?.map(e => createElement("a", { href: e[0], textContent: e[1] }))),
            ]
        ))
    }
    if (data[4]) {
        for (const element of data[4]) {
            if (element[0] === 0) {
                el.appendChild(createElement((element[2].length <= 2 ? element[2] : (element[2] === "h1a" ? "h1" : "span")) as "h1", {
                    textContent: element[1],
                    className: element[2],
                }))
            }
            if (element[0] === 1) {
                el.appendChild(createElement("img", {
                    src: element[1],
                    alt: element[2],
                    className: element[3],
                }))
            }
        }
    }
    if (data[5]) {
        let left = createElement("div", {
            className: "Left"
        },
            [
                createElement("div", {
                    className: "Scroll"
                },
                    data[5][1].map(e => createElement("div", {

                    },
                        [
                            createElement("img", {
                                srcset: e[1].map(o => o[1] + " " + o[2] * .9 + "w").join(",")
                            })
                        ]
                    ))
                )
            ]
        )
        const O = el.appendChild(createElement("div", {

        },
            [
                createElement("div", {
                    className: "Content"
                },
                    [
                        left,
                        createElement("div", {
                            className: "Right"
                        },
                            [
                                createElement("div", {
                                    className: "User"
                                },
                                    [
                                        createElement("img", {
                                            className: "User"
                                        },
                                            [

                                            ]
                                        ), createElement("div", {
                                            className: "User"
                                        },
                                            [

                                            ]
                                        )
                                    ]
                                )
                            ]
                        )
                    ],
                    {
                        click: e => e.stopPropagation()
                    }
                )
            ],
            {
                click: e => is || window.history.back()
            }
        ))
        const aspect = 3 / 4;
        const WIDTH_SIDE = 400;

        const fn = listen(window, "resize", () => {
            if (window.innerWidth < 600) {
                el.toggleAttribute("column", true)
                Object.assign(left.style, {
                    width: `${window.innerWidth}px`,
                    height: `${window.innerWidth / aspect}px`,
                });
                return
            }
            el.toggleAttribute("column", false)
            const availableWidth = window.innerWidth - WIDTH_SIDE - 32;
            const H = Math.min(
                window.innerHeight - 32,
                availableWidth / aspect
            );

            Object.assign(left.style, {
                width: `${H * aspect}px`,
                height: `${H}px`,
                marginInline: "auto",
            });
        });

        listen(el, "reset", () => {
            unlisten(window, "resize", fn)
        }, undefined, true)
        listen(el, "rendered", fn, undefined, true)

    }

    if (data[2]) {
        DataFeed(el.appendChild(createElement("div", {
            className: "UiGrid",
        })), data[2])
    }


    createElement("div", {
        role: "main",
        className: data[5] ? (!is ? "PostPage" : "PostPage MM") : ""
    }, [

    ], undefined, el as HTMLDivElement)

    parent.appendChild(el)
    if (location.pathname == "/create") return
    try {
        el.dispatchEvent(new Event("rendered"))

        el?.getAnimations()[0]?.cancel()
        await el?.animate([
            { transform: !data[5] || is ? "translateY(-16px)" : "scale(1.1)", opacity: "0" },
            { transform: "translateY(0)", opacity: "1" },
        ], {
            duration: 300,
            iterations: 1,
            easing: "ease-out"
        }).finished
    } catch (error) {

    }
}