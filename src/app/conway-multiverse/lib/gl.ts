type Value = number | number[] | WebGLTexture;

/** A shader program that knows the type of each of its uniforms. */
export class Program {
  private program: WebGLProgram;
  private setters: Record<string, (value: Value, unit: number) => void> = {};

  constructor(
    private gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
  ) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, `#version 300 es\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(program)!.map(gl.getShaderInfoLog, gl);
      throw new Error([gl.getProgramInfoLog(program), ...logs].join("\n"));
    }
    this.program = program;

    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let index = 0; index < count; index++) {
      const { name, type } = gl.getActiveUniform(program, index)!;
      const location = gl.getUniformLocation(program, name);
      this.setters[name.replace("[0]", "")] = this.createSetter(location, type);
    }
  }

  private createSetter(location: WebGLUniformLocation | null, type: number) {
    const { gl } = this;
    if (type === gl.UNSIGNED_INT_SAMPLER_2D || type === gl.SAMPLER_2D) {
      return (value: Value, unit: number) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value as WebGLTexture);
        gl.uniform1i(location, unit);
      };
    }
    const set = {
      [gl.INT]: gl.uniform1iv,
      [gl.BOOL]: gl.uniform1iv,
      [gl.INT_VEC2]: gl.uniform2iv,
      [gl.FLOAT]: gl.uniform1fv,
      [gl.FLOAT_VEC2]: gl.uniform2fv,
      [gl.FLOAT_VEC3]: gl.uniform3fv,
    }[type];
    if (!set) throw new Error(`No way to set a uniform of type ${type}.`);
    return (value: Value) =>
      set.call(gl, location, Array.isArray(value) ? value : [value as number]);
  }

  use(values: Record<string, Value>) {
    this.gl.useProgram(this.program);
    Object.entries(values).forEach(([name, value], unit) =>
      this.setters[name](value, unit),
    );
  }
}

/** A texture whose pixels are read one by one. */
export function createTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

export function createFramebuffer(
  gl: WebGL2RenderingContext,
  texture: WebGLTexture,
) {
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  return framebuffer;
}
