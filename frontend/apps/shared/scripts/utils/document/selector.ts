export const querySelector: Element["querySelector"] = (name: string, node?: ParentNode) => {
    return (node || document).querySelector(name)
}
export function querySelectorAll<T extends Node = Node>(name: string, node?: ParentNode): T[] {
    return (node || document).querySelectorAll(name) as unknown as T[]
}