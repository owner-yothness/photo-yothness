import { Alert } from "../customs/Alert";

export function ParceAndExecure(src: string): any {
    src = `[${src.slice(5)}]`;

    const data: Array<any> = JSON.parse(src);

    switch (data[0]) {
        case -0x0a:
            Alert(data[1])
            break;
    
        default:
            break;
    }

    return data;
}



