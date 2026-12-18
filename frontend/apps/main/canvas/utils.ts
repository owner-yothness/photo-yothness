export interface Program {
    program: WebGLProgram
    uniform(name: string): WebGLUniformLocation | null
}

export interface Target {
    texture: WebGLTexture
    fbo: WebGLFramebuffer
    width: number
    height: number
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh)
        gl.deleteShader(sh)
        throw new Error("Shader error: " + log)
    }
    return sh
}

export function createProgram(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
    const program = gl.createProgram()!
    const v = compile(gl, gl.VERTEX_SHADER, vs)
    const f = compile(gl, gl.FRAGMENT_SHADER, fs)
    gl.attachShader(program, v)
    gl.attachShader(program, f)
    gl.linkProgram(program)
    gl.deleteShader(v)
    gl.deleteShader(f)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error("Link error: " + gl.getProgramInfoLog(program))
    }
    const cache = new Map<string, WebGLUniformLocation | null>()
    return {
        program,
        uniform(name) {
            if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name))
            return cache.get(name) ?? null
        },
    }
}

export function createTexture(gl: WebGL2RenderingContext, mipmap = false) {
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR
    )
    return tex
}

export function createTarget(gl: WebGL2RenderingContext, width: number, height: number): Target {
    const texture = createTexture(gl)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { texture, fbo, width, height }
}
