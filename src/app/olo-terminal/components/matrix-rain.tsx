import { useEffect, useRef } from "react";

const GLYPHS =
  "ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ1234567890THEMATRIX";
const CELL = 16;
const FRAME_MS = 1000 / 15;

export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    /** The row each column has reached. They start above the screen. */
    const drops: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      while (drops.length * CELL < canvas.width) {
        drops.push(Math.floor(Math.random() * -30));
      }
    };

    const draw = () => {
      context.fillStyle = "rgba(0, 0, 0, 0.05)";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.font = `${CELL}px monospace`;

      for (const [column, row] of drops.entries()) {
        const glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        const x = column * CELL;
        const y = row * CELL;

        context.fillStyle = "rgba(255, 255, 255, 0.9)";
        context.fillText(glyph, x, y);
        context.fillStyle = "#00ff41";
        context.fillText(glyph, x, y - CELL);
        context.fillStyle = "#008f11";
        context.fillText(glyph, x, y - CELL * 2);

        const startsOver = y > canvas.height && Math.random() > 0.975;
        drops[column] = startsOver ? 0 : row + 1;
      }
    };

    let lastTime = 0;
    let animation = requestAnimationFrame(function loop(time) {
      animation = requestAnimationFrame(loop);
      const elapsed = time - lastTime;
      if (elapsed < FRAME_MS) return;
      lastTime = time - (elapsed % FRAME_MS);
      draw();
    });

    resize();
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 opacity-[0.22]"
    />
  );
}
