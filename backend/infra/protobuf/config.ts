import protobuf from "protobufjs";

export interface UserDataLogin {
    sessionData: string;
    users: Array<{
        user_id: number;
        cookie: string;
        data?: {
            name: string;
            profile?: string
            email?: string
        }
    }>
}

/**
 * @default ConfigRootProtobuf
 */
export default protobuf.Root.fromJSON({
    nested: {
        continuationToken: {
            fields: {
                entries: {
                    rule: "repeated",
                    type: "string",
                    id: 2
                },
                lengthItemsReadyRender: {
                    type: "int64",
                    id: 1
                },
            }
        },
        SearchParameters: {
            fields: {
                sort: {
                    type: "uint32",
                    id: 1
                },
                type: {
                    type: "uint32",
                    id: 2
                }
            }
        },
        UsersLoggedData: {
            fields: {
                sessionData:{
                    id: 2,
                    type: "string"
                },
                users: {
                    rule: "repeated",
                    type: "UsersLoggedDataAccount",
                    id: 1
                }
            }
        },
        UsersLoggedDataAccount: {
            fields: {
                user_id: {
                    type: "uint32",
                    id: 1
                },
                cookie: {
                    type: "string",
                    id: 2
                },
                data: {
                    type: "UsersLoggedDataAccountData",
                    id: 3
                }
            }
        },

        UsersLoggedDataAccountData: {
            fields: {
                name: {
                    type: "string",
                    id: 1
                },
                profile: {
                    type: "string",
                    id: 2
                },
                email: {
                    type: "string",
                    id: 3
                }
            }
        }
    }
})


