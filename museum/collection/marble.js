(() => {
  'use strict';

  // Radius measurements for an original turning. Each pair is [height, radius].
  const outline = [
    [-1,.27],[-.98,.32],[-.94,.33],[-.90,.32],[-.88,.24],[-.83,.23],
    [-.79,.19],[-.72,.18],[-.63,.28],[-.50,.43],[-.32,.61],[-.12,.71],
    [.04,.73],[.21,.70],[.38,.61],[.52,.46],[.60,.29],[.67,.23],
    [.78,.225],[.86,.25],[.91,.32],[.94,.36],[.985,.36],[1,.335]
  ];
  const hollow = [[.72,0],[.735,.065],[.76,.11],[.83,.15],[.91,.19],[.97,.235],[1,.273]];
  const tilt = .175;
  const tiltCos = Math.cos(tilt);
  const tiltSin = Math.sin(tilt);
  const clamp = (v,low=0,high=1) => Math.min(high,Math.max(low,v));

  function radiusAt(profile,y) {
    let hi = 1;
    while (hi < profile.length-1 && y > profile[hi][0]) hi++;
    const [a,ra] = profile[hi-1], [b,rb] = profile[hi];
    const [prevY,prevR] = profile[Math.max(0,hi-2)];
    const [nextY,nextR] = profile[Math.min(profile.length-1,hi+1)];
    const t = clamp((y-a)/(b-a)), t2 = t*t, t3 = t2*t;
    const m1 = (rb-prevR)/(b-prevY), m2 = (nextR-ra)/(nextY-a);
    const radius = (2*t3-3*t2+1)*ra + (t3-2*t2+t)*(b-a)*m1 +
      (-2*t3+3*t2)*rb + (t3-t2)*(b-a)*m2;
    return clamp(radius,Math.min(ra,rb),Math.max(ra,rb));
  }

  function geometry(section) {
    const vertices = [], indices = [];
    const start = section ? Math.PI/2-.24 : 0, end = section ? Math.PI*2-.24 : Math.PI*2;
    const slices = section ? 88 : 110;
    function vertex(x,y,z,nx,ny,nz) {
      const index = vertices.length/6;
      vertices.push(x,y,z,nx,ny,nz);
      return index;
    }
    function join(a,b) {
      for (let j=0;j<a.length-1;j++) indices.push(a[j],b[j],a[j+1],a[j+1],b[j],b[j+1]);
    }
    function ring(y,r,nr,ny) {
      const row=[];
      for (let j=0;j<=slices;j++) {
        const theta=start+(end-start)*j/slices, sn=Math.sin(theta), cs=Math.cos(theta);
        row.push(vertex(r*sn,y,r*cs,nr*sn,ny,nr*cs));
      }
      return row;
    }
    function surface(profile,sign) {
      let last;
      for (let i=0;i<=112;i++) {
        const min=profile[0][0], max=profile[profile.length-1][0];
        const y=min+(max-min)*i/112, lo=Math.max(min,y-.001), hi=Math.min(max,y+.001);
        const slope=(radiusAt(profile,hi)-radiusAt(profile,lo))/(hi-lo), len=Math.hypot(1,slope);
        const row=ring(y,radiusAt(profile,y),sign/len,-sign*slope/len);
        if(last) join(last,row);
        last=row;
      }
    }
    surface(outline,1);
    surface(hollow,-1);
    join(ring(1,.273,0,1),ring(1,.335,0,1));
    join(ring(-1,0,0,-1),ring(-1,.27,0,-1));
    if(section) {
      // With a wedge lifted out, each exposed face is made of the same solid
      // as the exterior. The shallow mouth remains open above its floor.
      for(const [theta,sign] of [[start,-1],[end,1]]) {
        const sn=Math.sin(theta), cs=Math.cos(theta);
        let last;
        for(let i=0;i<=192;i++) {
          const y=-1+2*i/192;
          const lo=y<hollow[0][0]?0:radiusAt(hollow,y);
          const row=[lo,radiusAt(outline,y)].map(r =>
            vertex(r*sn,y,r*cs,sign*cs,0,-sign*sn));
          if(last) join(last,row);
          last=row;
        }
      }
    }
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
  }

  // Original analytic 3D field. Both renderers evaluate it in object space.
  // The varying frequencies bend a family of parallel planes through the stone.
  const shader = `
    struct Settings { xScale:f32, yScale:f32, warp:f32, pad:f32 }
    @group(0) @binding(0) var<uniform> settings:Settings;
    struct Fragment { @builtin(position) position:vec4f, @location(0) point:vec3f, @location(1) normal:vec3f }
    @vertex fn vertexMain(@location(0) p:vec3f,@location(1) n:vec3f)->Fragment {
      var out:Fragment;
      let sy=p.y*0.9847265-p.z*0.1741081;
      let depth=p.z*0.9847265+p.y*0.1741081;
      out.position=vec4f(p.x*settings.xScale,sy*settings.yScale,0.5-depth*0.25,1.);
      out.point=p; out.normal=n; return out;
    }
    fn bend(p:vec3f)->f32 {
      let slow=sin(dot(p,vec3f(2.7,2.4,-1.9))+0.9*sin(dot(p,vec3f(-1.8,2.2,1.6))));
      let mid=sin(dot(p,vec3f(5.4,-4.8,5.8))+2.1*slow);
      let fine=sin(dot(p,vec3f(13.1,12.7,8.3))+2.5*mid);
      let grain=sin(dot(p,vec3f(-37.5,30.7,21.5))+4.2*fine);
      return 0.53*slow+0.205*mid+0.065*fine+0.011*grain;
    }
    @fragment fn fragmentMain(in:Fragment)->@location(0) vec4f {
      let p=in.point;let n=normalize(in.normal);
      let field=(dot(p,vec3f(0.67,0.98,0.34))+settings.warp*bend(p))*16.;
      let band=(1.+cos(field))*0.5;
      let thread=pow((1.+cos(field+1.25+settings.warp*.62*sin(14.*p.y+9.*p.z)))*.5,96.);
      let dark=pow(band,20.)*.96+thread*.26;let gold=pow((1.+cos(field-0.47))*0.5,59.);
      let cloud=(1.+sin(dot(p,vec3f(8.,7.,6.))+3.*sin(p.z*5.-p.x*4.)))*0.5;
      let stone=mix(vec3f(.58,.62,.65),vec3f(.93,.85,.70),cloud*0.62+0.30);
      let base=mix(mix(stone,vec3f(.105,.16,.245),dark),vec3f(.88,.59,.29),gold*.49);
      let sun=max(dot(n,vec3f(-.48,.70,.53)),0.);
      let rim=max(dot(n,vec3f(.77,.25,-.57)),0.);
      let gloss=pow(max(dot(n,vec3f(-.29,.51,.81)),0.),32.);
      let light=.40+.62*sun+.12*rim;
      return vec4f(clamp(base*light+vec3f(.29,.30,.32)*gloss+vec3f(.02,.045,.10)*rim,vec3f(0.),vec3f(1.)),1.);
    }`;

  function softwareColor(x,y,z,nx,ny,nz,warp,data,i) {
    const length = 1/Math.hypot(nx,ny,nz);
    nx*=length; ny*=length; nz*=length;
    let bend=0;
    if(warp) {
      const slow=Math.sin(2.7*x+2.4*y-1.9*z+.9*Math.sin(-1.8*x+2.2*y+1.6*z));
      const mid=Math.sin(5.4*x-4.8*y+5.8*z+2.1*slow);
      const fine=Math.sin(13.1*x+12.7*y+8.3*z+2.5*mid);
      const grain=Math.sin(-37.5*x+30.7*y+21.5*z+4.2*fine);
      bend=.53*slow+.205*mid+.065*fine+.011*grain;
    }
    const field=(.67*x+.98*y+.34*z+bend)*16;
    const thread=((1+Math.cos(field+1.25+(warp ? .62*Math.sin(14*y+9*z) : 0)))*.5)**96;
    const dark=((1+Math.cos(field))*.5)**20*.96+thread*.26;
    const gold=((1+Math.cos(field-.47))*.5)**59*.49;
    const cloud=(1+Math.sin(8*x+7*y+6*z+3*Math.sin(z*5-x*4)))*.31+.30;
    const sun=Math.max(-.48*nx+.70*ny+.53*nz,0), rim=Math.max(.77*nx+.25*ny-.57*nz,0);
    const gloss=Math.max(-.29*nx+.51*ny+.81*nz,0)**32, light=.40+.62*sun+.12*rim;
    function channel(s1,s2,ink,ochre,glint,edge) {
      const rock=s1+(s2-s1)*cloud;
      const vein=rock+(ink-rock)*dark;
      return 255*((vein+(ochre-vein)*gold)*light+glint*gloss+edge*rim);
    }
    data[i]=channel(.58,.93,.105,.88,.29,.02);
    data[i+1]=channel(.62,.85,.16,.59,.30,.045);
    data[i+2]=channel(.65,.70,.245,.29,.32,.10);
    data[i+3]=255;
  }

  function softwareDraw(canvas,mesh,warp) {
    const ctx=canvas.getContext('2d'), width=canvas.width,height=canvas.height;
    const pixels=ctx.createImageData(width,height), depth=new Float32Array(width*height).fill(-Infinity);
    const verts=mesh.vertices, indices=mesh.indices, projected=new Float32Array(verts.length/2);
    const scale=Math.min(height*.419,width*.54);
    for(let i=0,j=0;i<verts.length;i+=6,j+=3) {
      projected[j]=width/2+verts[i]*scale;
      projected[j+1]=height/2-(verts[i+1]*tiltCos-verts[i+2]*tiltSin)*scale;
      projected[j+2]=verts[i+2]*tiltCos+verts[i+1]*tiltSin;
    }
    for(let j=0;j<indices.length;j+=3) {
      const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3;
      const ax=projected[a],ay=projected[a+1], bx=projected[b],by=projected[b+1], cx=projected[c],cy=projected[c+1];
      const divisor=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(divisor)<.0001) continue;
      const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))), x1=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
      const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))), y1=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
      for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
        const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/divisor;
        const v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/divisor, w=1-u-v;
        if(u<0||v<0||w<0) continue;
        const d=u*projected[a+2]+v*projected[b+2]+w*projected[c+2], index=y*width+x;
        if(d<=depth[index]) continue;
        depth[index]=d;
        const A=a*2,B=b*2,C=c*2;
        const interp=k=>u*verts[A+k]+v*verts[B+k]+w*verts[C+k];
        softwareColor(interp(0),interp(1),interp(2),interp(3),interp(4),interp(5),warp,pixels.data,index*4);
      }
    }
    ctx.putImageData(pixels,0,0);
  }

  async function gpuRenderer(canvas, meshes, onLost) {
    if(!navigator.gpu) return null;
    const adapter=await navigator.gpu.requestAdapter();
    if(!adapter) return null;
    const device=await adapter.requestDevice();
    let closed=false, depth, color, targetWidth=0, targetHeight=0, context;
    const resources=[];
    function release() {
      if(closed) return;
      closed=true;
      depth?.destroy(); color?.destroy();
      resources.forEach(buffer=>buffer.destroy());
      context?.unconfigure();
      device.destroy();
    }
    device.lost.then(()=>{
      if(!closed) { release(); onLost(); }
    });
    try {
      const module=device.createShaderModule({code:shader});
      const format=navigator.gpu.getPreferredCanvasFormat();
      const pipeline=await device.createRenderPipelineAsync({
        layout:'auto',
        vertex:{module,entryPoint:'vertexMain',buffers:[{arrayStride:24,attributes:[
          {shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'}]}]},
        fragment:{module,entryPoint:'fragmentMain',targets:[{format}]},
        primitive:{topology:'triangle-list'},
        depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'},
        multisample:{count:4}
      });
      if(closed) return null;
      function uploaded(array,usage) {
        const buffer=device.createBuffer({size:Math.ceil(array.byteLength/4)*4,usage:usage|GPUBufferUsage.COPY_DST});
        device.queue.writeBuffer(buffer,0,array);
        resources.push(buffer);return buffer;
      }
      const surfaces=meshes.map(mesh=>({
        vertex:uploaded(mesh.vertices,GPUBufferUsage.VERTEX),
        index:uploaded(mesh.indices,GPUBufferUsage.INDEX),
        count:mesh.indices.length
      }));
      const settings=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      resources.push(settings);
      const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:settings}}]});
      context=canvas.getContext('webgpu');
      if(!context) {release();return null;}
      context.configure({device,format,alphaMode:'premultiplied'});
      return {
        release,
        render(warp,section) {
          if(closed) return false;
          const w=canvas.width,h=canvas.height,scale=Math.min(h*.419,w*.54);
          if(w!==targetWidth||h!==targetHeight) {
            depth?.destroy();color?.destroy();
            const texture={size:[w,h],sampleCount:4,usage:GPUTextureUsage.RENDER_ATTACHMENT};
            depth=device.createTexture({...texture,format:'depth24plus'});
            color=device.createTexture({...texture,format});
            targetWidth=w;targetHeight=h;
          }
          device.queue.writeBuffer(settings,0,new Float32Array([2*scale/w,2*scale/h,warp?1:0,0]));
          const encoder=device.createCommandEncoder();
          const pass=encoder.beginRenderPass({
            colorAttachments:[{view:color.createView(),resolveTarget:context.getCurrentTexture().createView(),
              clearValue:{r:0,g:0,b:0,a:0},loadOp:'clear',storeOp:'discard'}],
            depthStencilAttachment:{view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}
          });
          const mesh=surfaces[Number(section)];
          pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.setVertexBuffer(0,mesh.vertex);
          pass.setIndexBuffer(mesh.index,'uint16');pass.drawIndexed(mesh.count);pass.end();
          device.queue.submit([encoder.finish()]);
          return true;
        }
      };
    } catch(error) {
      release();
      throw error;
    }
  }

  const style=`
    .marble-bench{--mb-ink:#f1e7d4;--mb-soft:#d2bd9f;--mb-edge:#685948;--mb-background:#191919;box-sizing:border-box;width:100%;min-width:0;color:var(--mb-ink);background:var(--mb-background);border:1px solid var(--mb-edge)}
    .marble-bench *{box-sizing:border-box}
    .marble-bench .mb-stage{position:relative;isolation:isolate;overflow:hidden;height:clamp(264px,35vw,412px);background:radial-gradient(ellipse at 49% 49%,#353532 0%,#202527 38%,#151a1c 74%,#111416 100%)}
    .marble-bench .mb-stage:before{position:absolute;content:"";width:45%;height:4%;left:27.5%;bottom:6.4%;border-radius:50%;background:#07090a;filter:blur(5px);opacity:.7}
    .marble-bench .mb-stage:after{content:"";position:absolute;inset:12px;pointer-events:none;background:linear-gradient(#8a7862,#8a7862) top left/10px 1px,linear-gradient(#8a7862,#8a7862) top left/1px 10px,linear-gradient(#8a7862,#8a7862) bottom right/10px 1px,linear-gradient(#8a7862,#8a7862) bottom right/1px 10px;background-repeat:no-repeat;opacity:.7}
    .marble-bench canvas{position:absolute;inset:0;display:block;width:100%;height:100%}
    .marble-bench canvas[hidden]{display:none}
    .marble-bench .mb-controls{border-top:1px solid var(--mb-edge);padding:12px 14px 0;display:flex;align-items:center;flex-wrap:wrap;gap:6px}
    .marble-bench button{appearance:none;cursor:pointer;border:1px solid var(--mb-edge);background:transparent;color:var(--mb-ink);padding:7px 10px;font:12px/1.4 var(--mono,ui-monospace,monospace)}
    .marble-bench button[aria-pressed=true]{background:#e6d7bd;color:#241f18;border-color:#e6d7bd}
    .marble-bench button:focus-visible{outline:2px solid #8fc5ff;outline-offset:3px}
    .marble-bench .mb-section{margin-left:auto}
    .marble-bench .mb-status{margin:0;padding:10px 14px 13px;font:12px/1.55 var(--mono,ui-monospace,monospace);color:var(--mb-soft)}
    @media(max-width:540px){.marble-bench .mb-section{margin-left:0}.marble-bench .mb-controls{padding-inline:10px}}
  `;

  window.mountMarble=function mountMarble(container) {
    if(!container || container.querySelector('.marble-bench')) return;
    const bench=document.createElement('div');
    bench.className='marble-bench';
    bench.innerHTML='<style>'+style+'</style><div class="mb-stage" role="img" aria-label="Museum stone vase with a rounded body, a narrow neck and a flared rim">'+
      '<canvas class="mb-gpu" hidden aria-hidden="true"></canvas><canvas class="mb-cpu" hidden aria-hidden="true"></canvas></div>'+
      '<div class="mb-controls" role="group" aria-label="Compare stone layers and inspect the interior">'+
      '<button type="button" class="mb-straight">Straight layers</button><button type="button" class="mb-warp">Warped veins</button>'+
      '<button type="button" class="mb-section">Cut away a quarter</button></div>'+
      '<p class="mb-status" role="status" aria-live="polite" aria-atomic="true"></p>';
    container.append(bench);
    const stage=bench.querySelector('.mb-stage'), gpuCanvas=bench.querySelector('.mb-gpu'), cpuCanvas=bench.querySelector('.mb-cpu');
    const status=bench.querySelector('.mb-status'), [straight,warped,cut]=bench.querySelectorAll('button');
    let meshes, gpu=null, pending=false, ready=false, visible=false, scheduled=0;
    let warp=true, section=false, last='', previewTimer=0, preview=false, removed=false;
    let densityTimer;
    function refreshText() {
      const pattern=warp?'Warped veins':'Straight layers';
      straight.setAttribute('aria-pressed',String(!warp));
      warped.setAttribute('aria-pressed',String(warp));
      cut.setAttribute('aria-pressed',String(section));
      status.textContent=section
        ? pattern+' cross the cut face and meet the outer surface at the same coordinates.'
        : warp?'The positions sampled inside the stone shift, bending the layers into veins.':'Evenly spaced planes cross the curved surface of the vase.';
    }
    function layoutCanvas(canvas,isGpu) {
      const box=stage.getBoundingClientRect();
      const density=window.devicePixelRatio||1;
      const limit=isGpu?2:Math.min(1.25,460/Math.max(box.height,1));
      const ratio=Math.min(density,limit,2048/Math.max(box.width,1),1200/Math.max(box.height,1));
      const w=Math.max(1,Math.round(box.width*ratio)),h=Math.max(1,Math.round(box.height*ratio));
      if(canvas.width!==w) canvas.width=w;
      if(canvas.height!==h) canvas.height=h;
      return w+'x'+h;
    }
    function schedule() {
      if(!visible||removed||scheduled) return;
      scheduled=requestAnimationFrame(()=>{
        scheduled=0;
        if(!bench.isConnected) {dispose();return;}
        if(!meshes||(!ready&&!preview)) return;
        const selectedCanvas=gpu?gpuCanvas:cpuCanvas, dimension=layoutCanvas(selectedCanvas,!!gpu);
        const key=[!!gpu,warp,section,dimension].join('/');
        if(key===last) return;
        if(gpu) {
          try {if(!gpu.render(warp,section)) return;}
          catch {gpu.release();gpu=null;schedule();return;}
        } else {
          softwareDraw(cpuCanvas,meshes[Number(section)],warp);
        }
        gpuCanvas.hidden=!gpu;cpuCanvas.hidden=!!gpu;last=key;
        bench.dataset.renderer=gpu?'webgpu':'software';
      });
    }
    function dispose() {
      if(removed) return;
      removed=true;clearTimeout(previewTimer);cancelAnimationFrame(scheduled);
      resize?.disconnect();visibility?.disconnect();
      clearInterval(densityTimer);
      window.removeEventListener('resize',schedule);
      gpu?.release();gpu=null;meshes=null;
    }
    function initialize() {
      if(pending) return;
      pending=true;
      meshes=[geometry(false),geometry(true)];
      if(!navigator.gpu) {ready=true;schedule();return;}
      previewTimer=setTimeout(()=>{preview=true;schedule();},300);
      gpuRenderer(gpuCanvas,meshes,()=>{
        gpu=null;ready=true;last='';schedule();
      }).then(renderer=>{
        if(removed) {renderer?.release();return;}
        gpu=renderer;
      }).catch(()=>{}).finally(()=>{
        clearTimeout(previewTimer);ready=true;schedule();
      });
    }
    function reveal(isVisible) {
      visible=isVisible;
      if(!bench.isConnected) {dispose();return;}
      clearInterval(densityTimer);
      if(visible) {
        initialize();schedule();
        // Some displays change density without resizing the element. This check
        // runs only in view and requests a frame only when the density changes.
        let density=window.devicePixelRatio;
        densityTimer=setInterval(()=>{
          if(!document.hidden && density!==window.devicePixelRatio) {
            density=window.devicePixelRatio; schedule();
          }
        },1000);
      }
    }
    const resize=window.ResizeObserver?new ResizeObserver(schedule):null;
    const visibility=window.IntersectionObserver?new IntersectionObserver(([entry])=>reveal(entry.isIntersecting),{rootMargin:'80px'}):null;
    if(resize) {
      try {resize.observe(stage,{box:'device-pixel-content-box'});}
      catch {resize.observe(stage);}
    }
    window.addEventListener('resize',schedule);
    if(visibility) visibility.observe(stage);else reveal(true);
    straight.addEventListener('click',()=>{warp=false;refreshText();schedule();});
    warped.addEventListener('click',()=>{warp=true;refreshText();schedule();});
    cut.addEventListener('click',()=>{section=!section;refreshText();schedule();});
    refreshText();
    return dispose;
  };
})();
