/* global Event, window, document, performance, ResizeObserver, requestAnimationFrame, cancelAnimationFrame */
import { createElement } from "react";
import { createRoot } from "@react-three/fiber";
import { Mesh, PlaneGeometry, ShaderMaterial } from "three";

const vertexShader = `
attribute vec2 uv;
uniform float time;
uniform vec2 breeze;
varying vec2 cloth;
varying float lightness;
void main(){
 float t=time*.55;
 float a=uv.x*13.+uv.y*4.+sin(uv.y*5.+t)*1.3+t+breeze.x*.8;
 float b=uv.x*24.-uv.y*5.+cos(t+uv.y*3.)+breeze.y*.65;
 float c=uv.x*6.+uv.y*7.-t;
 float fold=sin(a)*.6+sin(b)*.24+cos(c)*.35;
 float depth=.048*fold;
 vec2 xy=uv*2.-1.;
 xy.x+=.025*fold+.012*sin(c);
 xy.y+=.032*cos(a*.6)+.017*sin(b)+breeze.y*.008;
 gl_Position=vec4(xy*1.13,depth,1.+depth);
 cloth=uv;
 lightness=.84+.18*cos(a)+.115*cos(b)+.08*sin(c)+.08*fold;
}`;
const fragmentShader = `
precision highp float;
uniform float progress;
uniform float aspect;
varying vec2 cloth;
varying float lightness;
float circle(vec2 q,float r){return 1.-smoothstep(r-.012,r+.012,length(q));}
void main(){
 vec2 p=cloth;
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec2 block=p*vec2(6.*aspect,6.);
 block.x+=.5*mod(floor(block.y),2.);
 vec2 q=fract(block)-.5;
 q+=.017*sin(floor(block)*31.14)+.012*(grain-.5);
 float r=length(q);
 // Six-petal buti, a ring of dots and a resisted centre.
 float petal=abs(cos(3.*atan(q.y,q.x)));
 float leaf=smoothstep(.41,.47,petal)*smoothstep(.056,.09,r)*(1.-smoothstep(.155,.181,r+.11*(1.-petal)));
 float dots=circle(vec2(abs(q.x)-.185,abs(q.y)-.185),.021);
 vec3 dye=vec3(.142,.19,.371);
 float printInk=clamp(leaf*.78+dots*.87+circle(q,.046),0.,1.);
 float hem=abs(p.y-.154);
 if(hem<.073){
 float band=abs(hem-.05);
 printInk=max(1.-smoothstep(.002,.005,band),.75*(1.-smoothstep(.003,.006,abs(band-.012))));
 }
 vec3 base=mix(dye,vec3(.83,.855,.94),printInk*.83);
 float stitch=(1.-smoothstep(.003,.006,hem))*(1.-smoothstep(.31,.34,abs(fract(block.x*4.)-.5)))*step(p.x,progress);
 vec3 ink=mix(base,vec3(.99,.747,.22),stitch);
 float thread=.017*sin(gl_FragCoord.y*2.)+.03*(grain-.5);
 float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
 gl_FragColor=vec4(ink*lightness+thread,.73+.27*smoothstep(.015,.105,edge));
}`;

// Fiber's custom renderer contract, specialized to a single indexed plane.
// The material needs no lights, camera transforms, postprocessing or texture loaders.
function renderer(canvas, gl, mesh, frame) {
  const program = gl.createProgram();
  const buffers = [];
  for (const [type, source] of [
    [gl.VERTEX_SHADER, mesh.material.vertexShader],
    [gl.FRAGMENT_SHADER, mesh.material.fragmentShader],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error("Shader compilation failed");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error("Cloth link failed");
  gl.useProgram(program);
  const attribute = mesh.geometry.attributes.uv;
  function buffer(target, array) {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target, b);
    gl.bufferData(target, array, gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER, attribute.array);
  const slot = gl.getAttribLocation(program, "uv");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
  buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.geometry.index.array);
  const loc = (name) => gl.getUniformLocation(program, name);
  const time = loc("time"),
    breeze = loc("breeze"),
    progress = loc("progress"),
    aspect = loc("aspect");
  let dpr = 1;
  return {
    domElement: canvas,
    setPixelRatio(r) {
      dpr = Math.min(1.5, r);
    },
    setSize(w, h) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    render(scene) {
      if (!scene.children.includes(mesh)) return;
      const info = frame();
      if (!info) return;
      gl.uniform1f(time, info.t);
      gl.uniform2f(breeze, info.x, info.y);
      gl.uniform1f(progress, info.line);
      gl.uniform1f(aspect, canvas.width / canvas.height);
      gl.drawElements(
        gl.TRIANGLES,
        mesh.geometry.index.count,
        gl.UNSIGNED_SHORT,
        0,
      );
    },
    dispose() {
      for (const b of buffers) gl.deleteBuffer(b);
      gl.deleteProgram(program);
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
export async function mount(canvas, still = false) {
  const gl = canvas.getContext("webgl", {
    powerPreference: "low-power",
    antialias: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: still,
  });
  if (!gl) throw Error("No WebGL");
  const mesh = new Mesh(
    new PlaneGeometry(2, 2, 64, 64),
    new ShaderMaterial({ vertexShader, fragmentShader }),
  );
  const root = createRoot(canvas);
  let warmUntil,
    samples = 0,
    since = 0;
  let t = 0,
    previous = 0,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    visible = still,
    dead = false,
    store,
    handle = 0;
  const draw = () => {
    if (!dead && visible && !document.hidden) store?.getState().invalidate();
  };
  const driver = renderer(canvas, gl, mesh, () => {
    if (dead || !visible || document.hidden) return;
    const now = performance.now(),
      dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
    previous = now;
    t += dt;
    warmUntil ??= now + 1500;
    if (!still && now >= warmUntil) {
      if (!since) since = now;
      samples++;
      if (now - since >= 3000) {
        const fps = ((samples - 1) * 1000) / (now - since);
        canvas.dataset.fps = fps.toFixed(1);
        if (fps < 30) {
          visible = false;
          canvas.parentElement.dataset.fallback = "fps";
          canvas.parentElement.dataset.fps = fps.toFixed(1);
          requestAnimationFrame(() =>
            canvas.dispatchEvent(new Event("slowcloth")),
          );
          return;
        }
        samples = 0;
        since = 0;
      }
    }
    const blend = 1 - Math.exp(-dt * 5);
    x += (tx - x) * blend;
    y += (ty - y) * blend;
    if (!canvas.dataset.live) {
      canvas.dataset.live = "true";
      canvas.dispatchEvent(new Event("clothlive"));
    }
    if (!still) store?.getState().invalidate();
    return { t, x, y, line: still ? 1 : Math.min(1, t / 0.45) };
  });
  const dimensions = () => ({
    width: canvas.clientWidth,
    height: canvas.clientHeight,
    top: 0,
    left: 0,
  });
  await root.configure({
    gl: driver,
    frameloop: "demand",
    dpr: Math.min(1.5, window.devicePixelRatio),
    size: dimensions(),
  });
  store = root.render(createElement("primitive", { object: mesh }));
  const resize = new ResizeObserver(() => {
    const { width, height } = dimensions();
    store.getState().setSize(width, height);
    draw();
  });
  resize.observe(canvas);
  handle = requestAnimationFrame(draw);
  return {
    pause(value) {
      visible = !value;
      previous = 0;
      since = 0;
      samples = 0;
      if (visible) draw();
    },
    breeze(a, b) {
      tx = a;
      ty = b;
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(handle);
      resize.disconnect();
      root.unmount();
      driver.dispose();
    },
  };
}
