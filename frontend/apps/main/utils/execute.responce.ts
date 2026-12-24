import { L } from "../constructor";
import { Alert } from "../customs/Alert";

export function ParceAndExecure(src: string): any {
    src = `[${src.slice(5)}]`;

    const data: Array<any> = JSON.parse(src);
    const DataQ: Array<any> = data[0]

    switch (DataQ[0]) {
        case -0x0a:
            Alert(DataQ[1])
            break;
        case -11:
            const a = new URL(DataQ[1], location.origin)
            L(null, a) || (location.href = a.href)
            break;

        default:
            break;
    }

    return data;
}



