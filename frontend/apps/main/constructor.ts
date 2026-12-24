import type { DataPageRenderApplication, PageRenderResult, SearchFilterData } from "../../../backend/types/main"
import { createElement } from "../shared/scripts/utils/document/create";
import { querySelector, querySelectorAll } from "../shared/scripts/utils/document/selector";
import { listen, unlisten } from "../shared/scripts/utils/events/simple";
import { allEventForServerSizeRender, InicializeServerSizeRenderElement, refServerSizeRenderElement } from "../shared/scripts/utils/ssr/resolve";


import { app, CreateRequest, URL_MAST } from "./conf";
import { RenderModel } from "./model";
import { ParceAndExecure } from "./utils/execute.responce";
import { createPostActions } from "./post/actions";
import { RenderStudio } from "./studio";
import { Animate } from "./utils/animate";
import { closeCaseOpen, OpenCanvas } from "./canvas";
import { ToggleStateLoading } from "./toggles/body.loading";


function ColorLAST(V: number) {
    let D = "888888";
    if (V) {
        D = Number(V || 0x888888).toString(16);
        while (D && D.length < 6) {
            D = "0" + D
        }
    }
    return "#" + D
}

interface ProfileActionReply {
    ok: boolean
    error?: string
    followed?: boolean
    subscriptions?: number
}

function isProfileActionReply(value: unknown): value is ProfileActionReply {
    return typeof value === "object" && value !== null && "ok" in value
}


export function L(e: Event | null, el: HTMLAnchorElement | URL) {
    if (location.origin !== el.origin) return;
    el.pathname !== location.pathname && window.history.pushState({ url: el.href }, document.title, el.href);
    e && e.preventDefault();
    update();
    return true
}

let trackings: string[] = []
function pushTracking(data: string, force = Math.random() > .7) {
    trackings.push(data)
    force && sendDataTracking()
}

async function sendDataTracking() {
    if (trackings.length) {
        const clone = new URL(URL_MAST.href)
        clone.searchParams.set("tk", "1")
        for (const U of trackings) {

            CreateRequest(clone.href, { _signal: abort && abort.signal })._send(JSON.stringify([0x24, U]))
        }
        trackings = []
    }
}

function initializeLanguagePicker() {
    const button = document.querySelector<HTMLButtonElement>(".UiLanguageButton")
    const menu = document.querySelector<HTMLDivElement>(".UiLanguageMenu")
    if (!button || !menu) return

    const languageOptions = [...menu.querySelectorAll<HTMLButtonElement>("[data-language]")]
    const languages = new Set(languageOptions.map((option) => option.dataset.language))
    const positionMenu = () => {
        const buttonRect = button.getBoundingClientRect()
        const menuHeight = menu.offsetHeight
        const menuWidth = menu.offsetWidth
        const top = buttonRect.bottom + menuHeight + 8 > window.innerHeight
            ? Math.max(8, buttonRect.top - menuHeight - 8)
            : buttonRect.bottom + 8
        const left = Math.max(8, Math.min(
            window.innerWidth - menuWidth - 8,
            buttonRect.right - menuWidth
        ))
        menu.style.top = `${top}px`
        menu.style.left = `${left}px`
    }
    const closeMenu = () => {
        menu.hidden = true
        button.setAttribute("aria-expanded", "false")
    }

    button.addEventListener("click", (event) => {
        event.stopPropagation()
        menu.hidden = !menu.hidden
        button.setAttribute("aria-expanded", String(!menu.hidden))
        if (!menu.hidden) positionMenu()
    })
    menu.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) return
        const option = event.target.closest<HTMLButtonElement>("[data-language]")
        const language = option?.dataset.language
        if (!language || !languages.has(language)) return

        const preferenceCookie = document.cookie
            .split(";")
            .map((cookie) => cookie.trim())
            .find((cookie) => cookie.startsWith("PREF="))
        const preferences = new URLSearchParams(preferenceCookie?.slice(5) || "")
        preferences.set("hl", language)
        const secure = location.protocol === "https:" ? "; Secure" : ""
        document.cookie = `PREF=${preferences.toString()}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
        location.reload()
    })
    document.addEventListener("click", (event) => {
        if (
            event.target instanceof Node &&
            !button.contains(event.target) &&
            !menu.contains(event.target)
        ) {
            closeMenu()
        }
    })
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !menu.hidden) {
            closeMenu()
            button.focus()
        }
    })
    window.addEventListener("resize", () => {
        if (!menu.hidden) positionMenu()
    })
    window.addEventListener("scroll", () => {
        if (!menu.hidden) positionMenu()
    }, true)
}

listen(window, "pagehide", sendDataTracking)





const next = [...querySelectorAll<HTMLAnchorElement>("a")].filter(a => a.origin == location.origin);

allEventForServerSizeRender.skp = () => {
    const main = querySelector<HTMLElement>('[role="main"]');
    if (main) {
        main.setAttribute('tabindex', '-1');
        main.focus();
    }
}
InicializeServerSizeRenderElement()


initializeLanguagePicker()
URL_MAST.searchParams.set("hl", app[0])
allEventForServerSizeRender.fa = (e: Event) => {
    const form = refServerSizeRenderElement.fe as unknown as HTMLFormElement;
    if (!form.querySelector<HTMLInputElement>('input[name="q"]')?.value.trim()) {
        e.preventDefault()
        return
    }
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

    const searchForm = refServerSizeRenderElement.fe as unknown as HTMLFormElement
    const searchParams = new URLSearchParams(location.search)
    const searchInput = searchForm.querySelector<HTMLInputElement>('input[name="q"]')
    if (searchInput && location.pathname === "/search") {
        searchInput.value = searchParams.get("q") || ""
    }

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
    const requestXmlSecure = CreateRequest(URL_MAST.href, { _signal: abort && abort.signal })
    ToggleStateLoading(true)
    querySelector<HTMLElement>(":focus")?.blur?.()
    const data = new URLSearchParams(location.search);
    data.set("t", app[1][0])
    data.set("p", app[1][1])

    requestXmlSecure._send(data.toString(), (jsonStr) => {
        ToggleStateLoading(false)
        const [data, info] = ParceAndExecure(jsonStr)
        if (data[0] !== -11) data[0][7]?.[0] && (document.title = data[0][7][0])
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
const searchTokens = new WeakMap<HTMLDivElement, Map<string, string>>()

function createSearchFilterModal(data: SearchFilterData) {
    const createOptions = (section: SearchFilterData[0] | SearchFilterData[1], name: string, selected: number) =>
        createElement("section", {}, [
            createElement("strong", { textContent: section[0] }),
            ...section[1].map(([value, label]) => createElement("label", {}, [
                createElement("input", {
                    type: "radio",
                    name,
                    value: String(value),
                    checked: value === selected,
                }),
                createElement("span", { textContent: label })
            ])),
        ])
    const modal = createElement("div", { className: "UiSearchFilterModal", hidden: true }, [
        createOptions(data[0], "search_sort", data[4][0]),
        createOptions(data[1], "search_type", data[4][1]),
        createElement("button", {
            type: "button",
            className: "UiSearchFilterApply",
            textContent: data[2],
        }),
    ])
    searchTokens.set(modal, new Map(data[3].map(([sort, type, token]) => [`${sort}:${type}`, token])))
    return modal
}

function closeSearchFilters() {
    const modal = querySelector<HTMLDivElement>(".UiSearchFilterModal")
    const button = querySelector<HTMLButtonElement>(".UiSearchFilterButton")
    if (modal) modal.hidden = true
    button?.setAttribute("aria-expanded", "false")
}

function syncSearchParameters() {
    const modal = querySelector<HTMLDivElement>(".UiSearchFilterModal")
    const pp = querySelector<HTMLInputElement>('.UiSearchBox input[name="pp"]')
    if (!modal || !pp) return
    const sort = modal.querySelector<HTMLInputElement>('input[name="search_sort"]:checked')?.value || "0"
    const type = modal.querySelector<HTMLInputElement>('input[name="search_type"]:checked')?.value || "0"
    const token = searchTokens.get(modal)?.get(`${sort}:${type}`)
    if (token) pp.value = token
}

listen(document, "click", (event: Event) => {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest<HTMLButtonElement>(".UiSearchFilterButton")
    const modal = querySelector<HTMLDivElement>(".UiSearchFilterModal")
    if (button && modal) {
        const opening = modal.hidden
        modal.hidden = !opening
        button.setAttribute("aria-expanded", String(opening))
        if (opening) {
            const rect = button.getBoundingClientRect()
            modal.style.top = `${rect.bottom + 8}px`
            modal.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 312))}px`
        }
        return
    }
    if (event.target.closest(".UiSearchFilterApply")) {
        syncSearchParameters()
        const form = querySelector<HTMLFormElement>(".UiSearchBox form")
        if (!form || location.pathname !== "/search") return
        const params = new URLSearchParams()
        new FormData(form).forEach((value, key) => params.set(key, String(value)))
        const target = `${form.action}?${params.toString()}`
        window.history.pushState({ url: target }, document.title, target)
        closeSearchFilters()
        update()
        return
    }
    if (modal && !modal.contains(event.target) &&
        !event.target.closest(".UiSearchFilterButton")) {
        closeSearchFilters()
    }
})

listen(document, "change", (event: Event) => {
    if (event.target instanceof HTMLInputElement &&
        (event.target.name === "search_sort" || event.target.name === "search_type")) {
        syncSearchParameters()
    }
})

listen(document, "keydown", (event: any) => {
    if (event.key === "Escape") closeSearchFilters()
})
Render(refServerSizeRenderElement.pma, JSON.parse(refServerSizeRenderElement.pma.getAttribute("jsdata") || "null"))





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
                createElement("a", { className: "title", textContent: element[1], ...(element[3] ? { href: element[3] } : {}) }, [], { click: L }),
                elC
            ], {
                scroll: scrollFn,
                scrolled: scrollFn,
            })
            E.appendChild(createElement("button", { className: "UIGridRowBL", ariaLabel: "Scroll Left" }, [createElement("i", { textContent: "\ue5cb" })], { click: () => (elC.scrollBy({ left: -200, behavior: "smooth" }), setTimeout(scrollFn, 320)) }))
            DataFeed(elC, element[2])
            E.appendChild(createElement("button", { className: "UIGridRowBR", ariaLabel: "Scroll Right" }, [createElement("i", { textContent: "\ue5cc" })], { click: () => (elC.scrollBy({ left: 200, behavior: "smooth" }), setTimeout(scrollFn, 320)) }))

            el.appendChild(E)
            listen(window, "resize", scrollFn)
            Promise.resolve().then(scrollFn)
        } else if (element[0] == 1) {
            el.appendChild(createElement("a", {
                href: element[2],
                className: "PostContent RRA"
            }, [
                createElement("img", {
                    src: element[1]
                })
            ],
                {
                    click: L
                }
            ))

        } else if (element[0] == 3) {
            let D = ColorLAST(element[4])
            el.appendChild(createElement("a", {
                href: element[2],
                className: "Album RRA"
            }, [
                createElement("div", {
                    className: "Image"

                }, [
                    createElement("div", { className: "bg-1" }),
                    createElement("div", { className: "bg-0" }),
                    element[5] !== -1 ? createElement("div", { className: "count" },
                        [
                            createElement("i", { textContent: "image" }),
                            document.createTextNode(String(element[5] || "0"))
                        ]
                    ) : document.createDocumentFragment(),
                    createElement("img", {
                        src: element[1]
                    }),
                ]),
                createElement("div", {

                }, [
                    createElement("h3", {
                        textContent: element[3] || ""
                    })
                ])
            ],
                {
                    click: L
                }
            )).style.setProperty("--color", D)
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
                    },

                    ),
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
        } else if (element[0] === 9 || element[0] === -1) {
            const token = element[1]
            let loading = false
            let observer: IntersectionObserver | null = null
            const loadMore = () => {
                if (loading || !loadButton.isConnected) return
                loading = true
                loadButton.disabled = true
                loadButton.textContent = "Loading More"
                observer?.disconnect()

                const endpoint = new URL(URL_MAST.href)
                endpoint.searchParams.set("cl", "1")
                endpoint.searchParams.set("path", location.pathname)
                const params = new URLSearchParams(location.search)
                params.set("continuation", token)
                params.set("t", app[1][0])
                params.set("p", app[1][1])

                const fail = (error: unknown) => {
                    console.error("Failed to load feed continuation", error)
                    if (!loadButton.isConnected) return
                    loading = false
                    loadButton.disabled = false
                    loadButton.textContent = "Err"
                }

                try {
                    CreateRequest(endpoint.href)._send(params.toString(), (response) => {
                        if (typeof response !== "string" || response.length < 6) {
                            fail(new Error("Empty continuation response"))
                            return
                        }
                        try {
                            const payload = JSON.parse(
                                "[" + response.slice(5) + "]"
                            ) as [string, unknown]
                            const nextPage = JSON.parse(
                                payload[0]
                            ) as DataPageRenderApplication
                            if (!Array.isArray(nextPage[2])) {
                                fail(new Error("Invalid continuation page"))
                                return
                            }
                            observer?.disconnect()
                            loadButton.remove()
                            if (!el.isConnected) return
                            DataFeed(el, nextPage[2])
                        } catch (error) {
                            fail(error)
                        }
                    })
                } catch (error) {
                    fail(error)
                }
            }
            const loadButton = createElement(
                "button",
                {
                    className: "FeedContinuation",
                    textContent: "Load More",
                    ariaLabel: "Load More Content"
                },
                [],
                { click: loadMore }
            )
            if (typeof IntersectionObserver !== "undefined") {
                observer = new IntersectionObserver((entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) loadMore()
                }, { rootMargin: "400px 0px" })
                observer.observe(loadButton)
            }
            el.appendChild(loadButton)
        }
    }
}





let model: HTMLDivElement = null!;

export async function Render(el: HTMLElement, payload: PageRenderResult | null) {
    if (!payload) return
    if (payload[0] === -11) {
        location.assign(payload[1])
        return
    }
    const [data, extra] = payload

    let r = false
    const is = el.hasAttribute("ssr");
    el.removeAttribute("ssr");

    if (!model) {
        model = querySelector<HTMLDivElement>(".UiModel, .PostPage") || model
    }
    model && (r = true)

    try {
        const X = (data?.[9] || data?.[5]) ? null : model || el;
        sendDataTracking()
        is || X?.getAnimations()[0]?.cancel()
        is || await X?.animate([
            { transform: "translateY(0)" },
            { transform: "translateY(16px)", opacity: "0" },
        ], {
            duration: 300,
            iterations: 1,
            easing: "ease-in"

        }).finished
        el.dispatchEvent(new Event("reset"))
    } catch (error) { }
    finally {
        model?.remove()
        model = null!
    }

    while (el.firstChild && (is || (!data || !data[9] && !data[5]))) {
        el.firstChild.remove()
    }
    if (!data || !el.parentElement) {
        return;
    }
    el.style.display = (data?.[9] || data?.[5]) && is ? "none" : ""
    const parent = el.parentElement
    parent.removeChild(el)

    document.body.setAttribute("path", location.pathname);
    document.body.toggleAttribute(
        "home-feed",
        location.pathname === "/" && !!data[2]?.length
    );
    for (const element of next) {
        element.toggleAttribute("selected", location.pathname == element.pathname);
    }

    if (location.pathname == "/create") {
        if (data[6]) OpenCanvas(data[6])
    } else closeCaseOpen()

    if (data[9]) {
        model = RenderModel(data[9])
        try {

            model.animate?.(
                [
                    { transform: "scale(1.2)", opacity: 0 },
                    { transform: "scale(1)", opacity: 1 }
                ],
                {
                    duration: 300,
                    easing: "ease-out"
                }
            )
        } catch (error) {

        }
    }
    if (data[8]) {
        const storyPostIds = (data[2] || [])
            // @ts-ignore
            .flatMap((row) => {
                if (row[0] !== 1 || typeof row[2] !== "string") return []
                const match = row[2].match(/^\/post\/([^/?#]+)$/)
                return match ? [match[1]] : []
            })
            .slice(0, 4)
        const paddingEl = createElement("div")
        const Bg = createElement("div", { className: "Bg" })
        const el2 = data[8][2] ? createElement("a", {
            href: data[8][2][0],

            className: "Top"
        },
            [
                paddingEl,
                createElement("img", {
                    src: data[8][2][1]
                })
            ],
            { click: L }
        ) : paddingEl
        el.appendChild(createElement("div", {
            className: "UiHeaderAlbum"
        },
            [
                el2,
                createElement("div", {}, [
                    createElement("h1", { textContent: data[8][0] }),
                    ...(storyPostIds.length
                        ? [createElement("a", {
                            className: "AlbumShareStory",
                            href: `/create?r=${storyPostIds.map(encodeURIComponent).join(",")}`,
                            textContent: "Share Story",
                            ariaLabel: "Share story",
                        }, [], { click: L })]
                        : []),
                ]),
                Bg
            ]
        ))
        if (data[8][2]) {
            paddingEl.style.paddingBottom = ((1 / data[8][2][2]) * 100) + "%"
            Bg.style.backgroundImage = `url(${data[8][2][1]})`
        } else {
            Bg.style.backgroundColor = "#000"
            Bg.style.webkitFilter =
                Bg.style.filter
                = "none"
        }

    }
    if (data[3]) {
        let subscriptionCount: HTMLSpanElement = null!
        const followStatus = createElement("span", {
            className: "UiProfileActionStatus",
            role: "status",
        }) as HTMLSpanElement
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
                                    data[3][1][1].map((e, index) => {
                                        const value = createElement("span", {
                                            textContent: e[0],
                                        }) as HTMLSpanElement
                                        if (index === 0) subscriptionCount = value
                                        return createElement("span", {}, [
                                            createElement("i", { textContent: e[2] }),
                                            value,
                                        ])
                                    })
                                ),
                                createElement("div",
                                    {},
                                    [
                                        ...data[3][2].map(e => {

                                            return createElement(e[4][0] == 0 ? "a" : "button", {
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
                                                })
                                        }),
                                        followStatus,
                                    ]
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
                createElement("div", { className: "ActionRow" }, data[1][3]?.map(e =>
                    createElement("a", { href: e[0], textContent: e[1] }, [], { click: L })
                )),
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
            if (element[0] === 2) {
                el.appendChild(createElement("a", {
                    textContent: element[1],
                    href: element[2],
                    className: "AboutLink"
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
                                srcset: e[1].map(o => o[1] + " " + o[2] * .9 + "w").join(","),
                                alt: e[0]
                            }, [],
                                {
                                    load: (e: Event) => {
                                        if (!data[5]![6]) return
                                        let timeId: number = null!
                                        const remove = () => {
                                            clearTimeout(timeId)
                                        }
                                        listen(el, "reset", remove)
                                        timeId = setTimeout(() => {
                                            remove()
                                            pushTracking(data[5]![6]!, is)
                                        }, 2000)
                                    }
                                })
                        ]
                    ))
                )
            ]
        )
        const O = model = document.body.appendChild(createElement("div", {
            className: (data[5] ? (!is ? "PostPage" : "PostPage MM") : "")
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
                                createElement("a", {
                                    className: "OwnerPost",
                                    href: data[5][3][1]
                                },
                                    [
                                        createElement("img", {
                                            className: "User",
                                            src: data[5][3][3]
                                        }), createElement("div", {
                                            className: "Metadata"
                                        },
                                            [
                                                createElement("span", {
                                                    textContent: data[5][3][2]
                                                }),
                                                createElement("div", {
                                                    textContent: data[5][3][0]
                                                })
                                            ]
                                        )
                                    ],
                                    {
                                        click: L
                                    }
                                ),
                                createPostActions(
                                    String(data[5][0]),
                                    data[5][7] || [0, 0],
                                    {
                                        canDelete: data[5][8] === true,
                                        nextPostHref: data[5][9],
                                        ownerHref: data[5][3][1],
                                        autoNext: true,
                                    }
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
        O.style.setProperty("--color", ColorLAST(data[5][4] || 0x888888))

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


    const main = createElement("div", {
        role: "main",
        className: data[8] ? "Row" : ""
    }, [

    ], undefined, el as HTMLDivElement)
    const searchFilters = extra?.[0] === 0 ? extra[1] : null
    const filterButton = querySelector<HTMLButtonElement>(".UiSearchFilterButton")
    if (filterButton) filterButton.hidden = location.pathname !== "/search" || !searchFilters
    if (location.pathname === "/search" && searchFilters) {
        main.appendChild(createSearchFilterModal(searchFilters))
    }
    if (extra?.[0] === 1) RenderStudio(main, extra[1], L)

    parent.appendChild(el)
    if (location.pathname == "/create") return
    try {
        el.dispatchEvent(new Event("rendered"))
        const elB = querySelector(".PostPage") || el
        r || data[9] || await Animate(elB, [
            { transform: !data[5] || is ? "translateY(-16px)" : "scale(1.1)", opacity: "0" },
            { transform: "translateY(0)", opacity: "1" },
        ])
    } catch (error) {

    }
}


