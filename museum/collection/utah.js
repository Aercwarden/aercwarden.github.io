(() => {
  'use strict';

  const records = {
    1975: {name: 'Martin Newell', finding: 'The opening exposes the empty shell. Newell left the underside unmodelled.'},
    1976: {name: 'Jim Blinn', finding: 'The opening remains. Blinn reduced the height to three quarters.'},
    1987: {name: 'Frank Crow', finding: 'Crow’s rounded base now spans the opening.'}
  };
  const home = {yaw: -0.16, pitch: 0.16, zoom: 1.08};

  // Portable software view of the same exported vertices. Only front faces
  // contribute pixels, so the open underside remains visible on either backend.
  function softwareRenderer(canvas) {
    const context = canvas.getContext('2d', {alpha: true});
    if (!context) return null;
    let image, depths, projected;
    return function draw(mesh, camera) {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const ratio = Math.min(devicePixelRatio || 1, 800 / Math.max(bounds.width, bounds.height));
      const w = Math.max(1, Math.round(bounds.width * ratio));
      const h = Math.max(1, Math.round(bounds.height * ratio));
      if (!image || w !== canvas.width || h !== canvas.height) {
        canvas.width = w; canvas.height = h;
        image = context.createImageData(w,h);
        depths = new Float32Array(w*h);
      }
      const {vertices, indices, visibleIndexCount} = mesh;
      const count = vertices.length / 8;
      if (!projected || projected.length !== count*6) projected = new Float32Array(count*6);
      const sy=Math.sin(camera.yaw), cy=Math.cos(camera.yaw);
      const sp=Math.sin(camera.pitch), cp=Math.cos(camera.pitch);
      const focal=Math.min(w,h)*0.305*5.5*camera.zoom;
      for (let i=0; i<count; i++) {
        const v=i*8, p=i*6;
        const x=vertices[v], y=vertices[v+1], z=vertices[v+2];
        const z1=cy*z-sy*x, vx=cy*x+sy*z, vy=cp*y-sp*z1, vz=sp*y+cp*z1;
        const k=focal/(5.5-vz);
        projected[p]=w/2+k*vx; projected[p+1]=h/2-k*vy; projected[p+2]=1/(5.5-vz);
        const nx=vertices[v+3], ny=vertices[v+4], nz=vertices[v+5];
        const zNormal=cy*nz-sy*nx, a=cy*nx+sy*nz, b=cp*ny-sp*zNormal, c=sp*ny+cp*zNormal;
        const diffuse=Math.max(0,-0.48*a+0.74*b+0.46*c);
        const fresnel=Math.pow(1-Math.max(0,Math.min(1,c)),2.7);
        const rx=2*c*a, ry=2*c*b;
        const strip=Math.exp(-Math.pow((0.72*rx+0.69*ry-0.36)*6,2));
        const edge=Math.exp(-Math.pow((rx-0.22*ry-0.68)*11,2));
        projected[p+3]=20+63*diffuse+24*fresnel+119*strip+46*edge;
        projected[p+4]=37+87*diffuse+63*fresnel+115*strip+70*edge;
        projected[p+5]=81+99*diffuse+56*fresnel+68*strip+87*edge;
      }
      depths.fill(0);
      image.data.fill(0);
      for(let t=0;t<visibleIndexCount;t+=3) {
        const a=indices[t]*6,b=indices[t+1]*6,c=indices[t+2]*6;
        const x=projected[a],y=projected[a+1];
        const bx=projected[b]-x,by=projected[b+1]-y,cx=projected[c]-x,cy2=projected[c+1]-y;
        const area=bx*cy2-by*cx;
        if(area>=-0.00001) continue;
        const minX=Math.max(0,Math.ceil(Math.min(x,x+bx,x+cx)-0.5)),maxX=Math.min(w-1,Math.floor(Math.max(x,x+bx,x+cx)-0.5));
        const minY=Math.max(0,Math.ceil(Math.min(y,y+by,y+cy2)-0.5)),maxY=Math.min(h-1,Math.floor(Math.max(y,y+by,y+cy2)-0.5));
        const db=cy2/area,dc=-by/area;
        for(let row=minY;row<=maxY;row++) {
          let wb=((minX+0.5-x)*cy2-(row+0.5-y)*cx)/area;
          let wc=((row+0.5-y)*bx-(minX+0.5-x)*by)/area;
          for(let col=minX;col<=maxX;col++,wb+=db,wc+=dc) {
            const wa=1-wb-wc;
            if(wb<0||wc<0||wa<0) continue;
            const at=row*w+col;
            const depth=wa*projected[a+2]+wb*projected[b+2]+wc*projected[c+2];
            if(depth<=depths[at]) continue;
            depths[at]=depth;
            for(let k=0;k<3;k++) image.data[at*4+k]=wa*projected[a+3+k]+wb*projected[b+3+k]+wc*projected[c+3+k];
            image.data[at*4+3]=255;
          }
        }
      }
      context.putImageData(image,0,0);
    };
  }

  function addStyle() {
    if (document.getElementById('utah-exhibit-style')) return;
    const style=document.createElement('style');
    style.id='utah-exhibit-style';
    style.textContent=`
      .utah-table{margin:0;--pot-rule:#9db2d13b;color:#dee9fb;min-width:0}
      .utah-table .utah-stage{isolation:isolate;position:relative;width:100%;height:clamp(260px,35vw,440px);background:radial-gradient(ellipse at 55% 45%,#263c61 0,#182741 42%,#0c1527 85%);overflow:hidden;touch-action:pan-y;cursor:grab;border:1px solid var(--pot-rule)}
      .utah-table .utah-stage:active{cursor:grabbing}
      .utah-table canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block}
      .utah-table [hidden]{display:none!important}
      .utah-table .utah-rule{position:absolute;bottom:8%;left:20%;right:20%;height:1px;background:linear-gradient(90deg,transparent,#8fadd440,transparent);pointer-events:none}
      .utah-table .utah-controlbar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--pot-rule)}
      .utah-table .utah-years{display:flex;flex-wrap:wrap;gap:4px}
      .utah-table button{cursor:pointer;font:500 12px/1.2 var(--mono,monospace);border:1px solid #93a8c458;padding:8px 10px;border-radius:3px;background:#152238;color:#dee9fb}
      .utah-table button:hover,.utah-table button[aria-pressed=true]{background:#30466b;color:#fff;border-color:#adc3e0}
      .utah-table :focus-visible{outline:2px solid #b5d7ff;outline-offset:2px}
      .utah-table .utah-info{display:block;margin:0;border:0;padding:9px 0;font:12px/1.55 var(--sans,Arial,sans-serif);color:#c4d2e5}
      .utah-table .utah-info p{font:inherit;margin:1px 0 4px;color:inherit}
      .utah-table .utah-info a{color:#c6dcff;text-decoration:underline;text-underline-offset:3px}
      @media(max-width:620px){.utah-table .utah-stage{height:clamp(235px,66vw,320px)}}
    `;
    document.head.append(style);
  }

  window.mountUtah = function mountUtah(container) {
    if (!container || container.querySelector('.utah-table')) return;
    addStyle();
    const figure=document.createElement('figure');
    figure.className='utah-table';
    figure.innerHTML=`<div class="utah-stage" role="group" tabindex="0" aria-label="Utah Teapot turntable. Drag or use the arrow keys to rotate.">
      <span class="utah-rule" aria-hidden="true"></span><canvas class="utah-cpu" aria-hidden="true"></canvas><canvas class="utah-gpu" aria-hidden="true" hidden></canvas>
      </div><div class="utah-controlbar"><div class="utah-years" role="group" aria-label="Historical model version">
      <button type="button" data-year="1975" aria-pressed="true">1975</button><button type="button" data-year="1976" aria-pressed="false">1976</button><button type="button" data-year="1987" aria-pressed="false">1987</button></div>
      <button class="utah-under" type="button" aria-pressed="false">View underside</button></div>
      <figcaption class="utah-info"><p class="utah-status" aria-live="polite"></p>Drag or use arrow keys to turn. &nbsp; <a href="https://graphics.cs.utah.edu/teapot/#v1975" target="_blank" rel="noopener">University of Utah model archive ↗</a></figcaption>`;
    container.replaceChildren(figure);
    const stage=figure.querySelector('.utah-stage'),cpu=stage.querySelector('.utah-cpu'),gpu=stage.querySelector('.utah-gpu');
    const under=figure.querySelector('.utah-under'),status=figure.querySelector('.utah-status');
    const camera={...home}; let year=1975,mesh=window.readUtahMesh(year),engine,frame=0,disposed=false;
    const drawSoftware=softwareRenderer(cpu);
    function paint() {
      frame=0;
      if(disposed) return;
      if(engine) engine.draw(camera);
      else drawSoftware?.(mesh,camera);
    }
    function redraw(){if(!frame)frame=requestAnimationFrame(paint)}
    function describe() {
      const underside=camera.pitch < -1.25;
      under.setAttribute('aria-pressed',String(underside));
      under.textContent=underside?'Return to profile':'View underside';
      const version=records[year];
      status.textContent=year+' · '+version.name+'. '+(underside?version.finding:
        year===1975?'Original proportions.':year===1976?'Blinn reduced the height to three quarters.':'Crow added a rounded base.');
      figure.querySelectorAll('[data-year]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.year)===year)));
    }
    function orbit(dx,dy) {
      const wasUnder=camera.pitch < -1.25;
      camera.yaw+=dx; camera.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,camera.pitch+dy));
      if(wasUnder!==(camera.pitch < -1.25)) describe();
      redraw();
    }
    let pointer=null;
    stage.addEventListener('pointerdown',e=>{
      if(pointer||e.button!==0)return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove',e=>{
      if(!pointer||pointer.id!==e.pointerId)return;
      orbit((e.clientX-pointer.x)*.01,(e.clientY-pointer.y)*.01);
      pointer.x=e.clientX;pointer.y=e.clientY;
    });
    stage.addEventListener('lostpointercapture',()=>{pointer=null});
    stage.addEventListener('keydown',e=>{
      const d={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowDown:[0,.14],ArrowUp:[0,-.14]}[e.key];
      if(d){e.preventDefault();orbit(...d)}
    });
    under.addEventListener('click',()=>{
      Object.assign(camera,home,{pitch:camera.pitch < -1.25 ? home.pitch : -Math.PI/2});
      describe();redraw();
    });
    figure.querySelectorAll('[data-year]').forEach(b=>b.addEventListener('click',()=>{
      year=Number(b.dataset.year);mesh=window.readUtahMesh(year);
      engine?.updateVertices(mesh.vertices);
      describe();redraw();
    }));
    const resize=new ResizeObserver(redraw);resize.observe(stage);
    describe();paint();
    figure.dataset.renderer='canvas2d';
    async function enableGPU() {
      if(!window.startSculptureGPU)return;
      try {
        const starting=mesh;
        const result=await window.startSculptureGPU(gpu,starting);
        if(disposed){result.destroy();return}
        if(mesh!==starting)result.updateVertices(mesh.vertices);
        engine=result;gpu.hidden=false;cpu.hidden=true;figure.dataset.renderer='webgpu';paint();
        result.lost.then(()=>{
          if(disposed)return;
          engine=null;gpu.hidden=true;cpu.hidden=false;figure.dataset.renderer='canvas2d';redraw();
        });
      } catch { redraw(); }
    }
    const observer=new IntersectionObserver(([e])=>{
      if(e.isIntersecting){observer.disconnect();enableGPU()}
    });
    observer.observe(stage);
    window.addEventListener('pagehide',e=>{
      if(e.persisted)return;
      disposed=true;engine?.destroy();resize.disconnect();observer.disconnect();cancelAnimationFrame(frame);
    });
  };
})();
