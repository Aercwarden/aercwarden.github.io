(() => {
  'use strict';

  const LEVELS = 28;
  const STEP = 0.082;
  const fallbackScenes = new WeakMap();

  // Sample a rounded square by walking its four corners and connecting them
  // with straight facets. Coordinates carry their horizontal outward normal.
  function outline(halfSide, cornerRadius) {
    const path = [];
    const shoulder = halfSide - cornerRadius;
    for (let corner=0; corner<4; corner++) {
      const centerX = [shoulder,-shoulder,-shoulder,shoulder][corner];
      const centerZ = [shoulder,shoulder,-shoulder,-shoulder][corner];
      for (let k=0; k<=5; k++) {
        const a = (corner+k/5)*Math.PI/2;
        const nx = Math.cos(a), nz = Math.sin(a);
        path.push({ x:centerX+cornerRadius*nx, z:centerZ+cornerRadius*nz, nx,nz });
      }
    }
    return path;
  }

  // Width, elevation and normal for each point on the frame's bevelled edge.
  // Small shoulder facets mark the transition from glass face to polished rim.
  const profile = [
    [1,0,1,0],[1,0.54,1,0.08],[0.96,0.83,0.73,0.68],
    [0.87,1,0.09,1],[-0.87,1,-0.09,1],[-0.96,0.83,-0.73,0.68],
    [-1,0.54,-1,0.08],[-1,-0.54,-1,-0.08],[-0.96,-0.83,-0.73,-0.68],
    [-0.87,-1,-0.09,-1],[0.87,-1,0.09,-1],[0.96,-0.83,0.73,-0.68],[1,-0.54,1,-0.08]
  ];

  function makeBloomMesh(turnDivisor = 29) {
    if (!Number.isInteger(turnDivisor) || turnDivisor < 2 || turnDivisor > 180) {
      throw new RangeError('The turn divisor must be an integer from 2 to 180.');
    }
    const turn = Math.PI / turnDivisor;
    const vertices = [], indices = [];
    const faces = [];
    const ringSize = profile.length+1;
    for (let level=0; level<LEVELS; level++) {
      const t = level/(LEVELS-1);
      const halfSide = 0.86 * 0.964 ** level + 0.25 * t ** 6;
      const width = halfSide*0.235;
      const halfHeight = 0.021 + 0.004*(1-t);
      const height = (level-(LEVELS-1)/2)*STEP;
      const cx = -0.145+0.29*t, cz = 0.07*Math.sin(Math.PI*2*t);
      const cos = Math.cos(level*turn), sin = Math.sin(level*turn);
      const path = outline(halfSide,halfSide*0.32);
      const start = vertices.length/8;
      const distance = [0];
      for (let i=0;i<path.length;i++) {
        const a=path[i], b=path[(i+1)%path.length];
        distance.push(distance[i]+Math.hypot(a.x-b.x,a.z-b.z));
      }
      for (let i=0; i<=path.length; i++) {
        const p = path[i%path.length];
        const u = distance[i]/distance[path.length];
        for (let j=0; j<=profile.length; j++) {
          const [across, lift, lateral, up] = profile[j%profile.length];
          const x = p.x+p.nx*across*width, z = p.z+p.nz*across*width;
          const nx = cos*p.nx+sin*p.nz, nz = -sin*p.nx+cos*p.nz;
          const unit = 1/Math.hypot(lateral,up);
          vertices.push(0.83*(cx+cos*x+sin*z),0.83*(height+lift*halfHeight),0.83*(cz-sin*x+cos*z),
            nx*lateral*unit,up*unit,nz*lateral*unit,u,j/profile.length);
          if (i===path.length || j===profile.length) continue;
          const a = start+i*ringSize+j, b=a+1, c=a+ringSize, d=c+1;
          indices.push(a,b,c,b,d,c);
          faces.push([a,b,d,c]);
        }
      }
    }
    const mesh={vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
    mesh.fallbackFaces = faces;
    mesh.material = 'amber';
    return mesh;
  }

  function prepareScene(canvas,mesh) {
    const ctx = canvas.getContext('2d',{alpha:true});
    if (!ctx) return null;
    const vertices=mesh.vertices, points=[];
    for (let i=0;i<vertices.length;i+=8) {
      points.push({x:vertices[i],y:vertices[i+1],z:vertices[i+2],sx:0,sy:0,depth:0});
    }
    const faces=mesh.fallbackFaces.map(indices=>{
      const normals=[0,0,0];
      for (const index of indices) for (let k=0;k<3;k++) normals[k]+=vertices[index*8+3+k];
      const len=Math.hypot(...normals);
      return {corners:indices.map(i=>points[i]),nx:normals[0]/len,ny:normals[1]/len,nz:normals[2]/len,depth:0};
    });
    const scene={mesh,ctx,points,faces,visible:[]};
    fallbackScenes.set(canvas,scene);
    return scene;
  }

  function drawBloomFallback(canvas, mesh, state) {
    let scene=fallbackScenes.get(canvas);
    if (!scene || scene.mesh!==mesh) scene=prepareScene(canvas,mesh);
    if (!scene) return;
    const {ctx,points,faces,visible}=scene, w=canvas.width,h=canvas.height;
    const cy=Math.cos(state.yaw), sy=Math.sin(state.yaw),cp=Math.cos(state.pitch),sp=Math.sin(state.pitch);
    const focus=Math.min(w,h)*0.305*(state.zoom??1)*5.5;
    for (const p of points) {
      const x=cy*p.x+sy*p.z,z=cy*p.z-sy*p.x, y=cp*p.y-sp*z;
      p.depth=sp*p.y+cp*z;
      const scale=focus/(5.5-p.depth);
      p.sx=w/2+x*scale;p.sy=h/2-y*scale;
    }
    visible.length=0;
    for (const f of faces) {
      const [a,b,c,d]=f.corners;
      if ((b.sx-a.sx)*(c.sy-a.sy)-(b.sy-a.sy)*(c.sx-a.sx)>=0) continue;
      f.depth=(a.depth+b.depth+c.depth+d.depth)*0.25;
      visible.push(f);
    }
    visible.sort((a,b)=>a.depth-b.depth);
    ctx.clearRect(0,0,w,h);
    ctx.lineJoin='round';
    for (const f of visible) {
      const nx=cy*f.nx+sy*f.nz,z=cy*f.nz-sy*f.nx, ny=cp*f.ny-sp*z,nz=sp*f.ny+cp*z;
      const [a,e,c,d]=f.corners;
      const rx=2*nz*nx, ry=2*nz*ny;
      const facing=Math.max(0,nz);
      const diffuse=Math.max(0,0.65*ny-0.44*nx+0.35*nz);
      const edge=(1-facing)**2;
      function tone(p) {
        const x=(p.sx-w/2)/Math.min(w,h), y=(p.sy-h/2)/Math.min(w,h);
        const key=Math.exp(-((0.66*rx+0.75*ry-0.31+0.92*x-0.58*y)**2)/0.018);
        const flash=Math.exp(-((ry-0.35*rx-0.55-0.92*x+0.85*y)**2)/0.014);
        const glint=Math.exp(-((rx-0.61*ry-0.38+0.87*x)**2)/0.004);
        const near=(p.depth+1.4)/2.8;
        const bright=0.85*key+0.65*flash+0.68*glint;
        const r=Math.min(255,47+62*near+67*diffuse+46*edge+130*bright);
        const g=Math.min(255,15+18*near+39*diffuse+32*edge+159*bright);
        const b=Math.min(255,5+6*near+7*diffuse+12*edge+136*bright);
        return 'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
      }
      const solid=tone(a);
      if (Math.abs(c.sx-a.sx)+Math.abs(c.sy-a.sy)>13) {
        const gradient=ctx.createLinearGradient(a.sx,a.sy,c.sx,c.sy);
        gradient.addColorStop(0,solid);
        gradient.addColorStop(0.5,tone({sx:(a.sx+c.sx)/2,sy:(a.sy+c.sy)/2,depth:f.depth}));
        gradient.addColorStop(1,tone(c));
        ctx.fillStyle=gradient;
      } else ctx.fillStyle=solid;
      ctx.beginPath();ctx.moveTo(a.sx,a.sy);ctx.lineTo(e.sx,e.sy);ctx.lineTo(c.sx,c.sy);ctx.lineTo(d.sx,d.sy);ctx.closePath();
      if (state.unwind > 0.5) {
        ctx.fillStyle = '#201611';
        ctx.fill();
        ctx.strokeStyle = '#d69e62';
        ctx.lineWidth = 0.55;
      } else {
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 0.65;
      }
      ctx.stroke();
    }
  }

  window.makeBloomMesh=makeBloomMesh;
  window.drawBloomFallback=drawBloomFallback;
})();
