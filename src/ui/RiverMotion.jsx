import { useEffect, useRef } from "react";

// Sample the existing reflections so the moving highlights keep the dusk palette.
export default function RiverMotion({ image, paused }) {
  const canvas = useRef(null);
  useEffect(() => {
    if (paused) return;
    const surface = canvas.current;
    const ctx = surface.getContext("2d");
    const photo = image.current;
    let frame;
    let last = 0;
    function paint(now) {
      frame = requestAnimationFrame(paint);
      if (now - last < 45 || !photo.naturalWidth || document.hidden) return;
      last = now;
      const n = surface.width;
      ctx.clearRect(0, 0, n, n);
      ctx.save();
      ctx.scale(n, n);
      ctx.beginPath();
      // Foreground water below the bridge, ending at the waterfall lip.
      const shore = [[.56,.585],[.69,.553],[.72,.567],[.73,.594],[.78,.612],[.795,.646],[.769,.665],[.713,.688],[.685,.715],[.626,.754],[.552,.773],[.483,.77],[.407,.751],[.46,.732],[.507,.701],[.538,.674],[.553,.64]];
      shore.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath();
      ctx.clip();
      const t = now / 1000;
      const band = 2 / n;
      for (let y=.55; y<.78; y+=band) {
        const offset = .0027*Math.sin(y*255+t*2.3) + .0015*Math.sin(y*480-t*1.4);
        ctx.drawImage(photo, .39*photo.naturalWidth, y*photo.naturalHeight, .43*photo.naturalWidth, band*photo.naturalHeight,
          .39+offset, y, .43, band);
      }
      ctx.restore();
    }
    frame = requestAnimationFrame(paint);
    return () => { cancelAnimationFrame(frame); ctx.clearRect(0,0,surface.width,surface.height); };
  }, [image, paused]);
  return <canvas ref={canvas} width={600} height={600} aria-hidden="true" className="river-motion" />;
}
