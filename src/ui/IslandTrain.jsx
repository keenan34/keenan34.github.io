import { useEffect, useId, useRef, useState } from "react";

// Distances along the track are measured before the camera's vertical foreshortening.
const route = [[502,525],[431,532],[354,547],[285,565],[244,582],[226,597],
  [222,609],[229,621],[252,633],[289,646],[337,657],[397,668],[458,679],[518,686]];
const points = route.map(([x,y]) => ({ x, y, d: 0 }));
for (let i=1; i<points.length; i++) {
  const a=points[i-1], b=points[i];
  b.d=a.d+Math.hypot(b.x-a.x,(b.y-a.y)*3.2);
}
const end=points.at(-1).d;
function at(d) {
  const i=points.findIndex((p,index) => index>0 && p.d>=d);
  const b=points[i<0 ? points.length-1 : i], a=points[i<0 ? points.length-2 : i-1];
  const t=(d-a.d)/(b.d-a.d);
  return [a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t];
}

// Each patch samples the corresponding metal, glass or roof from the original train photo.
function Face({ origin, u, v, sample }) {
  return <g transform={`matrix(${u[0]} ${u[1]} ${v[0]} ${v[1]} ${origin[0]} ${origin[1]})`}>
    <svg width="1" height="1" viewBox={sample} preserveAspectRatio="none" overflow="hidden">
      <image href="./chicago-island-dusk.jpg" width="1254" height="1254" />
    </svg>
  </g>;
}
function Car({ distance }) {
  const [cx,cy]=at(distance);
  const scale=.56+.44*Math.max(0,Math.min(1,(cy-526)/160));
  const a=at(distance-43*scale), b=at(distance+43*scale);
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const len=Math.hypot(dx,dy*3.2);
  const wx=-dy*3.2/len*27*scale, wy=dx/len*8.5*scale;
  const h=34*scale;
  const near=wy>=0?1:-1;
  const side=[a[0]+near*wx/2,a[1]+near*wy/2-h];
  const nose=dy>=0?b:a;
  return <>
    <Face origin={side} u={[dx,dy]} v={[0,h]} sample="398 634 84 29" />
    <Face origin={[nose[0]-wx/2,nose[1]-wy/2-h]} u={[wx,wy]} v={[0,h]} sample="487 643 25 30" />
    <Face origin={[a[0]-wx/2,a[1]-wy/2-h]} u={[dx,dy]} v={[wx,wy]} sample="431 629 33 4" />
  </>;
}
export default function IslandTrain({ paused, onOpen }) {
  const clip=useId();
  const clock=useRef(0);
  const [time,setTime]=useState(0);
  useEffect(() => {
    if (paused) return;
    let frame,previous;
    function tick(now) {
      if (previous===undefined) previous=now;
      if (now-previous>=32) {
        if (!document.hidden) clock.current+=Math.min(now-previous,100)/1000;
        previous=now;
        setTime(clock.current);
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  },[paused]);
  // A short dwell at each end makes the return trip continuous.
  const phase=(time+9)%22;
  const leg=Math.max(0,Math.min(1,phase<=11 ? phase/9 : (20-phase)/9));
  const head=150+(end-198)*(leg*leg*(3-2*leg));
  const distances=[head,head-81,head-157];
  const target=at(head);
  return <>
    <svg className="island-rail" viewBox="0 0 1254 1254" aria-hidden="true">
      <defs><clipPath id={clip}><path d="M 155 450 H 430 V 548 H 546 V 705 H 155 Z" /></clipPath></defs>
      <g clipPath={`url(#${clip})`} onClick={onOpen}>
        {distances.slice().reverse().map((d,i)=><Car key={i} distance={d} />)}
      </g>
    </svg>
    <button className="island-hit train-hit" style={{left:(target[0]/12.54)+"%",top:((target[1]-20)/12.54)+"%",width:"7%"}}
      onClick={onOpen} aria-label="Explore projects via the CTA train"><span>Projects</span></button>
  </>;
}

