import {
    BLUR_SCALE,
    STORY_HEIGHT as INITIAL_HEIGHT,
    STORY_WIDTH as INITIAL_WIDTH,
} from "./config"
import type { EditorState } from "./state"
import { BLUR_FRAG, SHAPE_FRAG, VERT } from "./shaders"
import { createProgram, createTarget, createTexture, type Program, type Target } from "./utils"
import { Dispose } from "../../shared/scripts/core/dispose"

export class StoryRenderer extends Dispose {
    private _gl: WebGL2RenderingContext
    private _canvas: HTMLCanvasElement
    private _width: number
    private _height: number
    private _shape: Program
    private _blurProg: Program
    private _vao: WebGLVertexArrayObject
    private _vbo: WebGLBuffer
    private _ping: Target
    private _pong: Target

    private _image: WebGLTexture | null = null
    private _imgW = 0
    private _imgH = 0
    private _blurPasses = 4
    private _bgDirty = true

    readonly _maxTextureSize: number

    constructor(canvas: HTMLCanvasElement) {
        const gl = canvas.getContext("webgl2", {
            alpha: false,
            antialias: false,
            preserveDrawingBuffer: true,
        })
        super()
        if (!gl) throw new Error("WebGL2 not supported")
        this._gl = gl
        this._canvas = canvas
        this._width = canvas.width || INITIAL_WIDTH
        this._height = canvas.height || INITIAL_HEIGHT
        this._maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE)

        this._shape = createProgram(gl, VERT, SHAPE_FRAG)
        this._blurProg = createProgram(gl, VERT, BLUR_FRAG)

        this._vao = gl.createVertexArray()!
        this._vbo = gl.createBuffer()!
        gl.bindVertexArray(this._vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vbo)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

        const bw = Math.max(1, Math.round(this._width * BLUR_SCALE))
        const bh = Math.max(1, Math.round(this._height * BLUR_SCALE))
        this._ping = createTarget(gl, bw, bh)
        this._pong = createTarget(gl, bw, bh)
    }

    get hasImage() {
        return !!this._image
    }

    _setCanvasSize(width: number, height: number) {
        if (width === this._width && height === this._height) return
        const gl = this._gl
        for (const target of [this._ping, this._pong]) {
            gl.deleteTexture(target.texture)
            gl.deleteFramebuffer(target.fbo)
        }

        this._width = width
        this._height = height
        this._canvas.width = width
        this._canvas.height = height
        const blurWidth = Math.max(1, Math.round(width * BLUR_SCALE))
        const blurHeight = Math.max(1, Math.round(height * BLUR_SCALE))
        this._ping = createTarget(gl, blurWidth, blurHeight)
        this._pong = createTarget(gl, blurWidth, blurHeight)
        this._bgDirty = true
    }

    _setImage(bitmap: ImageBitmap) {
        const gl = this._gl
        if (this._image) gl.deleteTexture(this._image)
        this._image = createTexture(gl, true)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
        gl.generateMipmap(gl.TEXTURE_2D)
        this._imgW = bitmap.width
        this._imgH = bitmap.height
        this._bgDirty = true
    }

    _setBlur(passes: number) {
        if (passes === this._blurPasses) return
        this._blurPasses = passes
        this._bgDirty = true
    }

    get fitScale() {
        return Math.min(this._width / this._imgW, this._height / this._imgH)
    }

    _render(s: EditorState) {
        const gl = this._gl

        if (this._image && this._bgDirty) this._bakeBackground()

        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.viewport(0, 0, this._width, this._height)
        gl.clearColor(0.07, 0.07, 0.07, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        if (!this._image) return

        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.useProgram(this._shape.program)

        this._bindTex(this._ping.texture)
        this._setShape([0, 0, 1, 1], this._width, this._height, 0, 2, 0, [s.dim, s.dim, s.dim])
        this._quad(
            this._shape,
            this._width / 2,
            this._height / 2,
            this._width,
            this._height,
            this._width,
            this._height,
            -1
        )

        const scale = (
            s.cover
                ? Math.max(this._width / this._imgW, this._height / this._imgH)
                : this.fitScale
        ) * s.zoom
        const w = this._imgW * scale
        const h = this._imgH * scale
        const cx = this._width / 2 + s.offsetX
        const cy = this._height / 2 + s.offsetY
        const radius = Math.min(s.radius, w / 2, h / 2)

        if (s.shadow > 0) {
            const pad = s.shadow * 2
            this._setShape([0, 0, 1, 1], w, h, radius, 1, s.shadow, [1, 1, 1])
            this._quad(
                this._shape,
                cx,
                cy + s.shadow * 0.3,
                w + pad * 2,
                h + pad * 2,
                this._width,
                this._height,
                -1
            )
        }

        this._bindTex(this._image)
        this._setShape([0, 0, 1, 1], w, h, radius, 0, 0, [1, 1, 1])
        this._quad(this._shape, cx, cy, w, h, this._width, this._height, -1)
    }

    _dispose() {
        super._dispose()
        const gl = this._gl
        if (this._image) gl.deleteTexture(this._image)
        for (const t of [this._ping, this._pong]) {
            gl.deleteTexture(t.texture)
            gl.deleteFramebuffer(t.fbo)
        }
        gl.deleteBuffer(this._vbo)
        gl.deleteVertexArray(this._vao)
        gl.deleteProgram(this._shape.program)
        gl.deleteProgram(this._blurProg.program)
        gl.getExtension("WEBGL_lose_context")?.loseContext()
    }

    private _bakeBackground() {
        const gl = this._gl
        const { _ping: ping, _pong: pong } = this
        const rw = ping.width
        const rh = ping.height

        gl.disable(gl.BLEND)
        gl.bindFramebuffer(gl.FRAMEBUFFER, ping.fbo)
        gl.viewport(0, 0, rw, rh)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)

        gl.useProgram(this._shape.program)
        this._bindTex(this._image!)
        this._setShape(this._coverRect(), rw, rh, 0, 2, 0, [1, 1, 1])
        this._quad(this._shape, rw / 2, rh / 2, rw, rh, rw, rh, 1)

        gl.useProgram(this._blurProg.program)
        for (let i = 0; i < this._blurPasses; i++) {
            const step = 1 + i * 0.75
            this._blurPass(ping, pong, step / rw, 0)
            this._blurPass(pong, ping, 0, step / rh)
        }
        this._bgDirty = false
    }

    private _blurPass(src: Target, dst: Target, dx: number, dy: number) {
        const gl = this._gl
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo)
        this._bindTex(src.texture)
        gl.uniform2f(this._blurProg.uniform("uDir"), dx, dy)
        this._quad(this._blurProg, dst.width / 2, dst.height / 2, dst.width, dst.height, dst.width, dst.height, 1)
    }

    private _coverRect(): [number, number, number, number] {
        const ia = this._imgW / this._imgH
        const ca = this._width / this._height
        if (ia > ca) {
            const w = ca / ia
            return [(1 - w) / 2, 0, w, 1]
        }
        const h = ia / ca
        return [0, (1 - h) / 2, 1, h]
    }

    private _bindTex(tex: WebGLTexture) {
        this._gl.activeTexture(this._gl.TEXTURE0)
        this._gl.bindTexture(this._gl.TEXTURE_2D, tex)
    }

    private _setShape(
        uv: [number, number, number, number],
        boxW: number,
        boxH: number,
        radius: number,
        mode: number,
        soft: number,
        tint: [number, number, number]
    ) {
        const gl = this._gl
        const p = this._shape
        gl.uniform4f(p.uniform("uUvRect"), ...uv)
        gl.uniform2f(p.uniform("uBox"), boxW, boxH)
        gl.uniform1f(p.uniform("uRadius"), radius)
        gl.uniform1f(p.uniform("uMode"), mode)
        gl.uniform1f(p.uniform("uSoft"), soft)
        gl.uniform3f(p.uniform("uTint"), ...tint)
    }

    private _quad(
        p: Program,
        cx: number,
        cy: number,
        w: number,
        h: number,
        resX: number,
        resY: number,
        ySign: number
    ) {
        const gl = this._gl
        gl.uniform2f(p.uniform("uCenter"), cx, cy)
        gl.uniform2f(p.uniform("uSize"), w, h)
        gl.uniform2f(p.uniform("uRes"), resX, resY)
        gl.uniform1f(p.uniform("uYSign"), ySign)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
}
