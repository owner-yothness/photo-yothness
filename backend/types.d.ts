export type DataPageRender = {
    0: string,

    // header profile
    1?: [
        // name
        string,
        // details
        string,

        Array<[string, any[], string, any[], boolean] | [string, any[]]>,
        `${string}`,
        null,

        string | null,
        string,

    ]

    // colmun-simple
    2?: Array<[0, string, "EH1" | "EHS"] | []>
    // grid
    4?: Array<[0, string, string, string, number]>
}


export type DataPageRenderApplicationRow = [TypePost: 1|4, Src: string, Href: string, Aspact?: number, ChannelName?: string, Handle?: string]
export type DataPageRenderApplication = [
    Null: "",
    ProtoPage: [Title: string, Description: string, Icon: string, Action: [Href: string, Title: string][]] | null,
    FeedContent: Array<
        [TypeRow: 0, Title: string, Content: Array<DataPageRenderApplicationRow>, HrefTop?: string] | DataPageRenderApplicationRow
    > | null,
    HeaderUserChannel: null | [
        ProfileImage: [Src: string, Alt: string, HrefLink?: string, IsOwn?: boolean, isBig?: boolean],
        Details: [Title: string, DetalisInfo: Array<[Text: string, Id?: string, Icon?: string]>],
        Actions: Array<[Text: string, Style: "H" | "B", Icon: string | null, RightIcon: string | null, ServerData: [DoReq: 1, Data: string] | [DoOpen: 0, Src: string], ToggleData?: [Text: string, Style: "H" | "B", Icon: string | null, RightIcon: string | null, ServerData: [DoReq: 1, Data: string] | [DoOpen: 0, Src: string]]]>,
        BottomBar?: Array<[Text: string, Href: string, Icon?: string]> | null
    ],
    AboutPage: Array<
        [Type: 0, Text: string, ClassName: string] |
        [Type: 1, Src: string, Alt: string, ClassName: string]
    > | null,
    PostModel: [
        Id: string,
        MediaRow: Array<[
            AccessibilityCaption: string,
            MediaFile: Array<[
                Height: number,
                Source: string,
                Width: number
            ]>,
        ]>,
        Title: null | string,
        Owner: [
            FullName: string,
            Id: string,
            UserName: string,
            ProfileUrlPic: string
        ],
        isAds?: boolean
    ] | null,
    CreateScreen: [] | null,
    PageData: [
        Title: string,
        Description?: string
    ],
];