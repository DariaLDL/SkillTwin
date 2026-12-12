// A lightweight mesh rig for the existing Twin artwork. The source asset is unchanged.
export const MOTIONS = Object.freeze({hello:2200,pet:1600,cheer:1800,support:1900,victory:2700,think:1800,blink:320,idle:0});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
export function motionAt(mode,elapsed,clock=0,look=0,reduced=false){
 const duration=MOTIONS[mode]||0,t=duration?clamp(elapsed/duration,0,1):1;
 const envelope=duration?Math.sin(Math.PI*t):0;
 let head=.013*Math.sin(clock*1.1)+look*.025,arm=.02*Math.sin(clock*1.4),left=0,jump=0,lean=0,blush=0;
 if(mode==='hello'){arm=envelope*(-.24+.32*Math.sin(t*Math.PI*7));head+=.045*envelope;}
 if(mode==='pet'){head-=.075*envelope;arm-=.17*envelope;jump=.013*envelope;blush=.6*envelope;}
 if(mode==='cheer'){arm-=.33*envelope;left=.18*envelope;jump=.037*Math.pow(Math.sin(t*Math.PI*2),2)*envelope;blush=.5*envelope;}
 if(mode==='victory'){arm-=.47*envelope;left=.35*envelope;jump=.085*Math.pow(Math.sin(t*Math.PI*3),2)*envelope;head+=.04*Math.sin(t*Math.PI*4)*envelope;blush=.8*envelope;}
 if(mode==='support'){head+=.1*envelope;arm+=.12*envelope;lean=.01*envelope;}
 if(mode==='think'){head+=.05*envelope;arm+=.045*envelope;}
 return {head:reduced?0:head,arm:reduced?0:arm,left:reduced?0:left,jump:reduced?0:jump,lean:reduced?0:lean,breath:reduced?0:.0035*Math.sin(clock*2.1),scarf:reduced?0:.035*Math.sin(clock*2.4),blush:reduced?0:blush};
}
const vertex=`
attribute vec2 a_uv;
varying vec2 v_uv;
uniform vec4 u_pose; // head, right paw, left paw, hop
uniform vec4 u_life; // breathing, scarf, lean, pointer
vec2 rotateAround(vec2 p,vec2 c,float angle){float s=sin(angle),co=cos(angle);vec2 d=p-c;return c+vec2(co*d.x-s*d.y,s*d.x+co*d.y);}
float area(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return 1.-smoothstep(.45,1.05,length(d));}
void main(){
 v_uv=a_uv;vec2 p=a_uv;vec2 delta=vec2(0.);
 // Smooth bone weights keep the neck and shoulders continuous.
 float head=(1.-smoothstep(.39,.49,p.y))*smoothstep(.21,.32,p.x);
 delta+=(rotateAround(p,vec2(.53,.46),u_pose.x)-p)*head;
 float paw=area(p,vec2(.846,.51),vec2(.235,.20))*smoothstep(.59,.72,p.x);
 delta+=(rotateAround(p,vec2(.665,.59),u_pose.y)-p)*paw;
 float left=area(p,vec2(.19,.62),vec2(.14,.20))*(1.-smoothstep(.28,.38,p.x));
 delta+=(rotateAround(p,vec2(.29,.55),u_pose.z)-p)*left;
 float scarf=area(p,vec2(.16,.42),vec2(.16,.12))*(1.-smoothstep(.27,.34,p.x));
 delta+=(rotateAround(p,vec2(.31,.48),u_life.y)-p)*scarf;
 p+=delta;p.x+=(.89-p.y)*u_life.z;p.y-=u_pose.w;
 p.x=.5+(p.x-.5)*(1.+u_life.x);p.y=.97+(p.y-.97)*(1.+u_life.x);
 p=p*.86+vec2(.065,.065);gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
}`;
const fragment=`
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_face; // eyelid closure, happy cheeks
void eyelid(inout vec4 color,vec2 center,vec2 radius,vec2 skinUV){
 vec2 d=(v_uv-center)/radius;float inside=1.-smoothstep(.83,1.08,length(d));
 // The eyelid sweeps down over the eye; the brow remains untouched.
 float sweep=(1.-smoothstep(-1.05+u_face.x*2.15-.12,-1.05+u_face.x*2.15+.12,d.y));
 float cover=inside*sweep*step(.01,u_face.x);
 vec4 skin=texture2D(u_image,skinUV);color.rgb=mix(color.rgb,skin.rgb,cover);
 float line=1.-smoothstep(.055,.15,abs(d.y-(.18+.16*d.x*d.x)));
 float edge=1.-smoothstep(.64,.95,abs(d.x));
 color.rgb=mix(color.rgb,vec3(.11,.14,.23),line*edge*inside*smoothstep(.86,1.,u_face.x));
}
void main(){
 vec4 color=texture2D(u_image,v_uv);
 eyelid(color,vec2(.495,.274),vec2(.027,.030),vec2(.45,.303));
 eyelid(color,vec2(.664,.242),vec2(.023,.026),vec2(.707,.246));
 float cheek=exp(-dot((v_uv-vec2(.419,.351))/vec2(.048,.030),(v_uv-vec2(.419,.351))/vec2(.048,.030)));
 color.rgb=mix(color.rgb,vec3(1.,.69,.75),cheek*u_face.y*.3);
 gl_FragColor=color;
}`;
function compile(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e)}return s;}
function makeWebGLRig(canvas,image){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL unavailable');
 const shaders=[compile(gl,gl.VERTEX_SHADER,vertex),compile(gl,gl.FRAGMENT_SHADER,fragment)];
 const program=gl.createProgram();for(const s of shaders)gl.attachShader(program,s);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const points=[],indices=[],n=88;
 for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)points.push(x/n,y/n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*(n+1)+x;indices.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1)}
 const verts=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,verts);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(program,'a_uv');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.uniform1i(gl.getUniformLocation(program,'u_image'),0);
 const pose=gl.getUniformLocation(program,'u_pose'),life=gl.getUniformLocation(program,'u_life'),face=gl.getUniformLocation(program,'u_face');
 let lost=false;const onLost=e=>{e.preventDefault();lost=true;canvas.closest('[data-twin-scene]')?.classList.remove('is-rigged')};canvas.addEventListener('webglcontextlost',onLost);
 return {draw(p,blink){if(lost)return;const rect=canvas.getBoundingClientRect();const size=Math.round(Math.max(100,Math.min(620,rect.width*Math.min(devicePixelRatio||1,2))));if(canvas.width!==size){canvas.width=size;canvas.height=size;gl.viewport(0,0,size,size)}gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform4f(pose,p.head,p.arm,p.left,p.jump);gl.uniform4f(life,p.breath,p.scarf,p.lean,0);gl.uniform2f(face,blink,p.blush);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)},destroy(){canvas.removeEventListener('webglcontextlost',onLost);gl.deleteTexture(texture);gl.deleteBuffer(verts);gl.deleteBuffer(indexBuffer);for(const s of shaders)gl.deleteShader(s);gl.deleteProgram(program)}};
}
function makeSoftwareRig(canvas,image){
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Canvas unavailable');
 const skin=document.createElement('canvas');skin.width=image.naturalWidth;skin.height=image.naturalHeight;const sk=skin.getContext('2d');sk.drawImage(image,0,0);
 const pixels=sk.getImageData(0,0,skin.width,skin.height).data,w=skin.width,h=skin.height;
 const colorAt=(x,y)=>{const i=(Math.round(y*h)*w+Math.round(x*w))*4;return `rgb(${pixels[i]},${pixels[i+1]},${pixels[i+2]})`};
 const eyes=[{x:.495,y:.274,rx:.027,ry:.030,skin:colorAt(.45,.303)},{x:.664,y:.242,rx:.023,ry:.026,skin:colorAt(.707,.246)}];
 const smoothRange=(a,b,v)=>smooth(clamp((v-a)/(b-a),0,1));
 const area=(x,y,cx,cy,rx,ry)=>1-smoothRange(.45,1.05,Math.hypot((x-cx)/rx,(y-cy)/ry));
 const n=16,points=[],triangles=[];
 for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){const u=x/n,v=y/n;points.push({u,v,head:(1-smoothRange(.39,.49,v))*smoothRange(.21,.32,u),paw:area(u,v,.846,.51,.235,.20)*smoothRange(.59,.72,u),left:area(u,v,.19,.62,.14,.20)*(1-smoothRange(.28,.38,u)),scarf:area(u,v,.16,.42,.16,.12)*(1-smoothRange(.27,.34,u))})}
 const opaque=(x,y)=>pixels[(clamp(Math.round(y*h),0,h-1)*w+clamp(Math.round(x*w),0,w-1))*4+3]>8;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  if(![[0,0],[1,0],[0,1],[1,1],[.5,.5]].some(([dx,dy])=>opaque((x+dx)/n,(y+dy)/n)))continue;
  const i=y*(n+1)+x;triangles.push([i,i+1,i+n+1],[i+1,i+n+2,i+n+1]);
 }
 const turn=(x,y,cx,cy,angle,weight)=>{const si=Math.sin(angle),co=Math.cos(angle),dx=x-cx,dy=y-cy;return [(co*dx-si*dy-dx)*weight,(si*dx+co*dy-dy)*weight]};
 function eyelid(e,blink){if(blink<.01)return;sk.save();sk.beginPath();sk.ellipse(e.x*w,e.y*h,e.rx*w,e.ry*h,0,0,Math.PI*2);sk.clip();sk.fillStyle=e.skin;sk.fillRect((e.x-e.rx)*w,(e.y-e.ry)*h,e.rx*2*w,e.ry*2*h*clamp(blink*1.1,0,1));if(blink>.86){sk.strokeStyle='#242b40';sk.lineWidth=1.5;sk.lineCap='round';sk.beginPath();sk.moveTo((e.x-e.rx*.8)*w,(e.y+e.ry*.23)*h);sk.quadraticCurveTo(e.x*w,(e.y+e.ry*.55)*h,(e.x+e.rx*.8)*w,(e.y+e.ry*.23)*h);sk.stroke()}sk.restore()}
 return {renderer:'canvas2d',draw(p,blink){
  const rect=canvas.getBoundingClientRect(),size=Math.round(Math.max(100,Math.min(450,rect.width*Math.min(devicePixelRatio||1,1.25))));if(canvas.width!==size){canvas.width=size;canvas.height=size}
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size);
  sk.clearRect(0,0,w,h);sk.drawImage(image,0,0);for(const eye of eyes)eyelid(eye,blink);
  const target=points.map(pt=>{let x=pt.u,y=pt.v,dx=0,dy=0;for(const [cx,cy,a,weight] of [[.53,.46,p.head,pt.head],[.665,.59,p.arm,pt.paw],[.29,.55,p.left,pt.left],[.31,.48,p.scarf,pt.scarf]]){if(weight){const d=turn(x,y,cx,cy,a,weight);dx+=d[0];dy+=d[1]}}x+=dx;y+=dy;x+=(.89-y)*p.lean;y-=p.jump;x=.5+(x-.5)*(1+p.breath);y=.97+(y-.97)*(1+p.breath);return [(x*.86+.065)*size,(y*.86+.065)*size]});
  for(const ids of triangles){
   const src=ids.map(i=>[points[i].u*w,points[i].v*h]),dst=ids.map(i=>target[i]);
   const [s0,s1,s2]=src,[d0,d1,d2]=dst,ux=s1[0]-s0[0],uy=s1[1]-s0[1],vx=s2[0]-s0[0],vy=s2[1]-s0[1],det=ux*vy-vx*uy;
   const xx=d1[0]-d0[0],xy=d1[1]-d0[1],yx=d2[0]-d0[0],yy=d2[1]-d0[1];
   const a=(xx*vy-yx*uy)/det,b=(xy*vy-yy*uy)/det,c=(yx*ux-xx*vx)/det,d=(yy*ux-xy*vx)/det,e=d0[0]-a*s0[0]-c*s0[1],f=d0[1]-b*s0[0]-d*s0[1];
   ctx.save();ctx.beginPath();const cx=(d0[0]+d1[0]+d2[0])/3,cy=(d0[1]+d1[1]+d2[1])/3;
   dst.forEach(([x,y],i)=>{const len=Math.hypot(x-cx,y-cy)||1,ex=(x-cx)/len*1.1,ey=(y-cy)/len*1.1;i?ctx.lineTo(x+ex,y+ey):ctx.moveTo(x+ex,y+ey)});ctx.closePath();ctx.clip();ctx.setTransform(a,b,c,d,e,f);const sx=Math.max(0,Math.min(...src.map(p=>p[0]))-4),sy=Math.max(0,Math.min(...src.map(p=>p[1]))-4),sw=Math.min(w-sx,w/n+8),sh=Math.min(h-sy,h/n+8);ctx.drawImage(skin,sx,sy,sw,sh,sx,sy,sw,sh);ctx.restore();
  }
 },destroy(){skin.width=1;skin.height=1}};
}
function makeRig(canvas,image){try{const rig=makeWebGLRig(canvas,image);rig.renderer='webgl';return rig}catch{const fallback=canvas.cloneNode(false);canvas.replaceWith(fallback);return makeSoftwareRig(fallback,image)}}

const labels={hello:'Привет! Дай пять!',pet:'Пять! Погнали учиться.',cheer:'Есть! Правильный ответ.',support:'Попробуем ещё раз. Я рядом.',victory:'Урок пройден! Отличная работа.',think:'Давай подумаем вместе.',blink:'Я тебя вижу.',idle:''};
let activeCleanup=()=>{};
export function mountTwinScenes(root=document){
 activeCleanup();
 const hosts=[...root.querySelectorAll('[data-twin-scene]')],controllers=[],listeners=[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),schedule={frame:0,live:true};
 const listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);listeners.push(()=>target.removeEventListener(type,fn,opts))};
 for(const host of hosts){
  const canvas=host.querySelector('canvas'),fallback=host.querySelector('img'),button=host.querySelector('.twin-touch'),status=host.querySelector('.twin-response');
  if(!canvas||!fallback)continue;
  const ctl={host,mode:host.dataset.mode||'idle',started:performance.now(),nextBlink:performance.now()+2400+Math.random()*1800,blinkStart:-9999,look:0,targetLook:0,visible:false,rig:null,disposed:false};
  ctl.react=(mode)=>{if(!MOTIONS.hasOwnProperty(mode))return;ctl.mode=mode;ctl.started=performance.now();if(mode==='blink'){ctl.blinkStart=ctl.started;ctl.nextBlink=ctl.started+4500}host.dataset.reaction=mode;if(status)status.textContent=labels[mode]||'';host.classList.toggle('has-response',mode==='pet');};
  controllers.push(ctl);
  const ready=()=>{if(!schedule.live||ctl.disposed)return;try{ctl.rig=makeRig(canvas,fallback);host.dataset.renderer=ctl.rig.renderer;host.classList.add('is-rigged');ctl.react(ctl.mode);if(reduced.matches)ctl.rig.draw(motionAt('idle',0,0,0,true),0)}catch(error){host.dataset.rigError=error.message;host.classList.add('twin-static');}};
  if(fallback.complete&&fallback.naturalWidth)ready();else listen(fallback,'load',ready,{once:true});
  if(button)listen(button,'click',()=>ctl.react('pet'));
  listen(host,'pointermove',e=>{const r=host.getBoundingClientRect();ctl.targetLook=clamp((e.clientX-r.left)/r.width*2-1,-1,1)});
  listen(host,'pointerleave',()=>{ctl.targetLook=0});
  listen(host,'twin:react',e=>ctl.react(e.detail?.mode||'pet'));
 }
 const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{for(const entry of entries){const c=controllers.find(c=>c.host===entry.target);if(c)c.visible=entry.isIntersecting}},{rootMargin:'60px'}):null;
 for(const c of controllers){if(observer)observer.observe(c.host);else c.visible=true}
 let last=0;
 function frame(now){if(!schedule.live)return;schedule.frame=requestAnimationFrame(frame);if(document.hidden||now-last<32)return;last=now;
  for(const c of controllers){if(!c.rig||!c.visible||c.disposed)continue;
   if(reduced.matches){if(!c.wasReduced)c.rig.draw(motionAt('idle',0,0,0,true),0);c.wasReduced=true;continue}c.wasReduced=false;
   c.look+=(c.targetLook-c.look)*.09;
   if(now>c.nextBlink){c.blinkStart=now;c.nextBlink=now+3100+Math.random()*2700}
   const age=now-c.blinkStart,blink=age>=0&&age<210?Math.sin(age/210*Math.PI):0;
   const ageMode=now-c.started;if(MOTIONS[c.mode]&&ageMode>MOTIONS[c.mode]){c.mode='idle';c.host.dataset.reaction='idle';c.host.classList.remove('has-response')}
   c.rig.draw(motionAt(c.mode,ageMode,now/1000,c.look),blink);
  }
 }
 schedule.frame=requestAnimationFrame(frame);
 activeCleanup=()=>{schedule.live=false;cancelAnimationFrame(schedule.frame);observer?.disconnect();for(const off of listeners)off();for(const c of controllers){c.disposed=true;c.rig?.destroy()}};
 return activeCleanup;
}
