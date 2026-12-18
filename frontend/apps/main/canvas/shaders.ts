/** Single vertex: positions a rectangle (center + size in px) on the screen */
export const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;      // quad 0..1
uniform vec2 uCenter;
uniform vec2 uSize;
uniform vec2 uRes;
uniform float uYSign;                   // -1 = screen (y down) | 1 = framebuffer
out vec2 vUv;
out vec2 vLocal;
void main() {
    vec2 local = (aPos - 0.5) * uSize;
    vec2 ndc = (uCenter + local) / uRes * 2.0 - 1.0;
    gl_Position = vec4(ndc.x, ndc.y * uYSign, 0.0, 1.0);
    vUv = aPos;
    vLocal = local;
}`

/** Image with rounded corners (SDF) + soft shadow + "no mask" mode */
export const SHAPE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vLocal;
uniform sampler2D uTex;
uniform vec4 uUvRect;      // x, y, w, h
uniform vec2 uBox;         // size of the rounded rectangle
uniform float uRadius;
uniform float uMode;       // 0 = image | 1 = shadow | 2 = image without mask
uniform float uSoft;
uniform vec3 uTint;
out vec4 outColor;

float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
    if (uMode > 0.5 && uMode < 1.5) {
        float d = sdRoundBox(vLocal, uBox * 0.5, uRadius);
        float a = (1.0 - smoothstep(-uSoft, uSoft, d)) * 0.5;
        outColor = vec4(0.0, 0.0, 0.0, a);
        return;
    }
    vec4 c = texture(uTex, uUvRect.xy + vUv * uUvRect.zw);
    float mask = 1.0;
    if (uMode < 0.5) {
        float d = sdRoundBox(vLocal, uBox * 0.5, uRadius);
        mask = 1.0 - smoothstep(-0.75, 0.75, d);
    }
    float a = c.a * mask;
    outColor = vec4(c.rgb * uTint * a, a);   // pre-multiplied alpha
}`

/** 9-tap separable Gaussian blur (5 samples using a linear filter) */
export const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vLocal;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 outColor;
void main() {
    vec4 s = texture(uTex, vUv) * 0.2270270270;
    s += texture(uTex, vUv + uDir * 1.3846153846) * 0.3162162162;
    s += texture(uTex, vUv - uDir * 1.3846153846) * 0.3162162162;
    s += texture(uTex, vUv + uDir * 3.2307692308) * 0.0702702703;
    s += texture(uTex, vUv - uDir * 3.2307692308) * 0.0702702703;
    outColor = s;
}`
