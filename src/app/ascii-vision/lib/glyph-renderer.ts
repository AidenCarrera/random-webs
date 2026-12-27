const VERTEX_SHADER = `#version 300 es
out vec2 uv;
void main() {
  // One triangle that covers the whole canvas.
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0, 1);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D cells;
uniform sampler2D slots;
uniform sampler2D atlas;
uniform float slotCount;
in vec2 uv;
out vec4 color;

void main() {
  vec2 position = uv * vec2(textureSize(cells, 0));
  ivec2 cell = ivec2(position);
  vec2 inCell = fract(position);
  float slot = round(texelFetch(slots, cell, 0).r * 255.0);
  // Thickened, because tiny characters would otherwise look faint.
  float glyph = min(1.0, texture(atlas, vec2((slot + inCell.x) / slotCount, inCell.y)).a * 1.8);

  // The picture bleeds softly behind the characters.
  vec4 ink = texelFetch(cells, cell, 0);
  vec4 bleed = texture(cells, uv);
  color = vec4(mix(bleed.rgb * bleed.a * 0.18, ink.rgb * ink.a, glyph), 1);
}`;

const TEXTURES = ["cells", "slots", "atlas"] as const;

/** Draws a grid of characters in one pass, however many there are. */
export class GlyphRenderer {
  private gl: WebGL2RenderingContext;
  private slotCount: WebGLUniformLocation | null;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2");
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX_SHADER],
      [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed.");
    }
    gl.useProgram(program);

    TEXTURES.forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      const filter = name === "slots" ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.slotCount = gl.getUniformLocation(program, "slotCount");
  }

  /** The atlas holds every character side by side, in equal slots. */
  setAtlas(atlas: HTMLCanvasElement, slotCount: number) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.uniform1f(this.slotCount, slotCount);
  }

  /** Cells hold each character's color, slots its place in the atlas. */
  setCells(cells: ImageData, slots: Uint8Array<ArrayBuffer>) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cells);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      cells.width,
      cells.height,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      slots,
    );
  }

  draw() {
    const { gl } = this;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
