export function setProp<T>(path: string, value: T, obj: object = window): T {
    const keys = path.split(".");
    let target = obj as Record<string, any>;

    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];

        if (i === keys.length - 1) {
            return target[key] = value;
        }

        target = target[key] ??= {};
    }

    return value;
};