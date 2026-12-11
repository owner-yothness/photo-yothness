export function getProp<T = any>(path: string, obj: object = window): T | undefined {
    const keys = path.split(".");
    let target = obj as Record<string, any>;

    for (const key of keys) {
        if (target == null) return undefined;

        target = target[key];
    }

    return target as T;
};