const HEADER = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

/** Covers the whole surface, and tells the fragment shader where it is. */
const COVER = `
out vec2 uv;
void main() {
  // One triangle that reaches past the corners.
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

/** A texture that can be drawn into. */
export type Surface = {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
};

type SurfaceOptions = {
  width: number;
  height: number;
  /** A sized format, such as gl.RGBA16F. */
  format: number;
  /** Blends between pixels when read. 32-bit floats can't be. */
  isSmooth?: boolean;
  hasMipmaps?: boolean;
};

export function createSurface(
  gl: WebGL2RenderingContext,
  { width, height, format, isSmooth = true, hasMipmaps }: SurfaceOptions,
): Surface {
  const levels = hasMipmaps
    ? Math.floor(Math.log2(Math.max(width, height))) + 1
    : 1;
  const filter = isSmooth ? gl.LINEAR : gl.NEAREST;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, levels, format, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    hasMipmaps ? gl.LINEAR_MIPMAP_LINEAR : filter,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error("This GPU can't draw into the textures the fluid needs.");
  }
  return { texture, framebuffer, width, height };
}

/** A shader can't write what it reads, so these swap after every pass. */
export type Pair = { read: Surface; write: Surface };

export const createPair = (
  gl: WebGL2RenderingContext,
  options: SurfaceOptions,
): Pair => ({
  read: createSurface(gl, options),
  write: createSurface(gl, options),
});

export function swap(pair: Pair) {
  [pair.read, pair.write] = [pair.write, pair.read];
}

export function clearSurface(gl: WebGL2RenderingContext, surface: Surface) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, surface.framebuffer);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

export function deleteSurface(gl: WebGL2RenderingContext, surface: Surface) {
  gl.deleteTexture(surface.texture);
  gl.deleteFramebuffer(surface.framebuffer);
}

type Uniform = number | number[] | Surface;

export class Program {
  private program: WebGLProgram;
  private locations: Record<string, WebGLUniformLocation | null> = {};

  constructor(
    private gl: WebGL2RenderingContext,
    fragment: string,
    vertex = COVER,
  ) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, HEADER + source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(program)!.map(gl.getShaderInfoLog, gl);
      throw new Error([gl.getProgramInfoLog(program), ...logs].join("\n"));
    }

    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let index = 0; index < count; index++) {
      const name = gl.getActiveUniform(program, index)!.name.replace("[0]", "");
      this.locations[name] = gl.getUniformLocation(program, name);
    }
    this.program = program;
  }

  /** Fills a surface, or the canvas when there is none. */
  fill(target: Surface | null, uniforms: Record<string, Uniform>) {
    this.draw(target, uniforms, this.gl.TRIANGLES, 3);
  }

  draw(
    target: Surface | null,
    uniforms: Record<string, Uniform>,
    mode: number,
    vertexCount: number,
  ) {
    const { gl } = this;
    const { width, height } = target ?? gl.canvas;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);

    let unit = 0;
    for (const [name, value] of Object.entries(uniforms)) {
      const location = this.locations[name];
      if (typeof value === "number") gl.uniform1f(location, value);
      else if (!Array.isArray(value)) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.texture);
        gl.uniform1i(location, unit++);
      } else if (value.length === 2) gl.uniform2fv(location, value);
      else gl.uniform3fv(location, value);
    }
    gl.drawArrays(mode, 0, vertexCount);
  }
}
