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


export type DataPageRenderApplicationRow =
    [TypePost: 1 | 4, Src: string, Href: string, Aspact?: number, ChannelName?: string, Handle?: string] |
    [TypePost: 3, Src: string, Href: string, Name: string, Color: number, Count: number] |
    [Cont: -1, ContinuationData: string] |
    [TypeContinuation: 9, token: string]

export type SearchFilterOption = [Value: number, Label: string]
export type SearchFilterData = [
    SortSection: [Label: string, Options: SearchFilterOption[]],
    TypeSection: [Label: string, Options: SearchFilterOption[]],
    ApplyLabel: string,
    ParameterTokens: [Sort: number, Type: number, Token: string][],
    Selected: [Sort: number, Type: number]
]

export type StudioSection = "home" | "posts" | "albums" | "analytics" | "settings"
export type StudioPostItem = [id: string, image: string, description: string, alt: string, createdAt: string, views: number]
export type StudioAlbumItem = [id: string, name: string, count: number, cover: string, photos: string[]]
export type StudioTabs = [LabelTabs: string, Tabs: Array<[Link: string, Text: string]>]
export type StudioI18n = [
    Status: [InvalidResponse: string, SaveFailed: string, Saved: string, ConnectionFailed: string],
    Overview: [Welcome: string, Creator: string, Posts: string, Views: string, Likes: string, CreateStory: string, ManagePosts: string, ManageCollections: string],
    Posts: [UploadTitle: string, UploadDescription: string, Upload: string, ChooseImage: string, UploadFailed: string, Title: string, Caption: string, ImageDescription: string, Save: string, Views: string, Empty: string],
    Albums: [NamePlaceholder: string, Create: string, ChoosePost: string, AddPhoto: string, Delete: string, ConfirmDelete: string, Rename: string, Photos: string, IncludedPosts: string, RemovePost: string, Title: string, Description: string, Empty: string],
    Analytics: [PublishedPosts: string, TotalViews: string, TotalLikes: string, ViewsTitle: string, Empty: string],
    Settings: [Title: string, Hidden: string, Public: string, HiddenDescription: string, PublicDescription: string, MakePublic: string, Hide: string, AccountTitle: string, AccountDescription: string, OpenAccount: string],
    Header: [Brand: string, Workspace: string, ViewProfile: string]
]
export type StudioPageData = [
    section: StudioSection,
    title: string,
    profile: [name: string, Top: string, hidden: boolean],
    posts: StudioPostItem[],
    albums: StudioAlbumItem[],
    metrics: [posts: number, views: number, likes: number],
    viewsByDay: [day: string, views: number][],
    accountUrl: string,
    tabs: StudioTabs,
    i18n: StudioI18n
]

export type PageExtraData =
    | [0, SearchFilterData]
    | [1, StudioPageData]

export type PageRenderPayload = [data: DataPageRenderApplication, extra?: PageExtraData]
export type PageRenderResult = PageRenderPayload | [-11, string]

export type CreateScreenPost = [
    id: string,
    imageSrc: string,
    description: string,
    authorName: string,
    authorHandle: string,
    authorProfileHref: string,
    postHref: string,
    createdAt: string
]

export type CreateScreenI18n = [
    CreateMode: [TypeLabel: string, Post: string, StoryPost: string, PostTitle: string, PostDescription: string, ChooseImage: string],
    Canvas: [
        Fields: [Zoom: string, Radius: string, Blur: string, Shadow: string, BackgroundDim: string],
        TextEditor: [
            StoryPlaceholder: string,
            SelectLayer: string,
            LinkPlaceholder: string,
            LinkLabelPlaceholder: string,
            Presets: [Classic: string, Modern: string, Typewriter: string, Elegant: string],
            LinkUrl: string,
            Cancel: string,
            EditText: string,
            Done: string,
            Text: string,
            Font: string,
            Size: string,
            Layer: string,
            Color: string,
            Delete: string,
            LinkLayer: string,
            TextLayer: string
        ],
        Actions: [
            OpenCanvas: string,
            CenterImage: string,
            AddText: string,
            AddLink: string,
            DeleteText: string,
            ExportPng: string,
            ExportJpg: string,
            FramedLayout: string,
            FillCanvas: string,
            AddImageLayer: string,
            RemoveImage: string,
            AddImage: string,
            SaveImage: string,
            ShareStory: string,
            UploadStory: string
        ],
        Upload: [
            Uploading: string,
            Failed: string,
            InvalidPostLink: string,
            Complete: string,
            PreparingStory: string,
            PrepareFailed: string,
            PostKind: string,
            StoryKind: string,
            EditorFailed: string
        ]
    ]
]

export type CreateScreenData = [posts: CreateScreenPost[], error: string | null, i18n: CreateScreenI18n]

export type DataPageRenderApplication = [
    JsonLDData: null | object[],
    ProtoPage: [Title: string, Description: string, Icon: string, Action: [Href: string, Title: string][]] | null,
    FeedContent: Array<
        [TypeRow: 0, Title: string, Content: Array<DataPageRenderApplicationRow>, HrefTop?: string] | DataPageRenderApplicationRow
    > | null,
    HeaderUserChannel: null | [
        ProfileImage: [Src: string, Alt: string, HrefLink?: string, IsOwn?: boolean, isBig?: boolean],
        Details: [Title: string, DetalisInfo: Array<[Text: string, Id?: string, Icon?: string]>],
        Actions: Array<[
            Text: string,
            Style: "H" | "B",
            Icon: string | null,
            RightIcon: string | null,
            ServerData: [DoReq: 1, Data: string] | [DoOpen: 0, Src: string],
            ToggleData?: [Text: string, Style: "H" | "B", Icon: string | null, RightIcon: string | null, ServerData: [DoReq: 1, Data: string] | [DoOpen: 0, Src: string]] | null,
            Action?: "follow",
            IsFollowing?: boolean
        ]>,
        BottomBar?: Array<[Text: string, Href: string, Icon?: string]> | null
    ],
    AboutPage: Array<
        [Type: 0, Text: string, ClassName: string] |
        [Type: 1, Src: string, Alt: string, ClassName: string] |
        [Type: 2, Title: string, Link: string]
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
        Color: number,
        isAds?: boolean,
        trackingData?: string,
        InteractionCounts?: [LikeCount: number, DislikeCount: number],
        CanDelete?: boolean,
        NextPostHref?: string | null
    ] | null,
    CreateScreen: CreateScreenData | null,
    PageData: [
        Title: string,
        Description?: string
    ],
    AlbumScreen?: [
        Name: string,
        Action: Array<[1, Name: string]>,
        Fisrt?: [Href: string, Src: string, Aspact: number]
    ] | null,
    ModelRenderScreen?: ModelInfo | null,
];


export type ModelInfo = [
    Title: string,
    Content: Array<
        [typeText: 0, Text: string, className: string] |
        [typeImage: 1, Src: string, Alt: string, className: string] |
        [typeForm: 3, Content: Array<[typeInput: 0, Name: string, Value: string] | [typeText: 2, Text: string, nameOf: string] | [typeButton: 1, Text: string, Style: "H" | "B", Icon?: string | null, RightIcon?: string | null, ServerData?: [DoReq: 1, Data: string] | [DoOpen: 0, Src: string]]>, data: [Action: string, dataReq: any]]
    >,
    Complements: [
        BottonCloseLabel: string,
    ]
]