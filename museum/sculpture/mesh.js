(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const RINGS = 288;
  const SIDES = 48;
  const STRIDE = 8;
  const SCALE = 0.416;
  const CAMERA_Z = 5.5;
  const fallbackScenes = new WeakMap();

  function normalize(x, y, z) {
    const length = Math.hypot(x, y, z);
    return [x / length, y / length, z / length];
  }

  // Each station has a frame tied to the torus' radial axis. Unlike a running
  // tangent frame, this construction agrees at the two ends of the closed loop.
  function station(t) {
    const angle = 2 * t + Math.PI / 2;
    const c = Math.cos(angle), s = Math.sin(angle);
    const c3 = Math.cos(3 * t), s3 = Math.sin(3 * t);
    const r = 2 + c3, dr = -3 * s3;
    const center = [SCALE * r * c, SCALE * r * s, SCALE * s3];
    const [tx, ty, tz] = normalize(dr * c - 2 * r * s, dr * s + 2 * r * c, 3 * c3);
    const alongT = tx * c + ty * s;
    const [ax, ay, az] = normalize(c - alongT * tx, s - alongT * ty, -alongT * tz);
    const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax;
    const roll = 0.3 + 0.48 * Math.sin(3 * t - 0.6);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    return {
      center,
      wide: [ax * cr + bx * sr, ay * cr + by * sr, az * cr + bz * sr],
      thin: [bx * cr - ax * sr, by * cr - ay * sr, bz * cr - az * sr],
      width: 0.185 + 0.039 * Math.cos(3 * t - 0.5),
      thickness: 0.107 + 0.020 * Math.cos(3 * t + 1.0)
    };
  }

  function makeSculptureMesh() {
    const ringSize = SIDES + 1;
    const vertices = new Float32Array((RINGS + 1) * ringSize * STRIDE);
    const indices = new Uint32Array(RINGS * SIDES * 6);
    const profile = [];
    // Denser vertices around the shoulders produce a rolled, bevelled profile
    // that still catches a narrow highlight when it turns edge-on.
    for (let side = 0; side < SIDES; side++) {
      const angle = TAU * side / SIDES;
      const c = Math.cos(angle), s = Math.sin(angle);
      profile.push([Math.sign(c) * Math.abs(c) ** 0.79, Math.sign(s) * Math.abs(s) ** 0.79]);
    }
    for (let ring = 0; ring <= RINGS; ring++) {
      const f = station(TAU * (ring % RINGS) / RINGS);
      for (let side = 0; side <= SIDES; side++) {
        const [a, b] = profile[side % SIDES];
        const p = STRIDE * (ring * ringSize + side);
        for (let k = 0; k < 3; k++) {
          vertices[p + k] = f.center[k] + a * f.width * f.wide[k] + b * f.thickness * f.thin[k];
        }
        vertices[p + 6] = ring / RINGS;
        vertices[p + 7] = side / SIDES;
      }
    }
    let cursor = 0;
    for (let ring = 0; ring <= RINGS; ring++) {
      const next = ((ring + 1) % RINGS) * ringSize;
      const prev = ((ring + RINGS - 1) % RINGS) * ringSize;
      const row = ring * ringSize;
      for (let side = 0; side <= SIDES; side++) {
        const p = (row + side) * STRIDE;
        const up = (next + side) * STRIDE, um = (prev + side) * STRIDE;
        const vp = (row + (side + 1) % SIDES) * STRIDE;
        const vm = (row + (side + SIDES - 1) % SIDES) * STRIDE;
        const ux = vertices[up] - vertices[um], uy = vertices[up+1] - vertices[um+1], uz = vertices[up+2] - vertices[um+2];
        const vx = vertices[vp] - vertices[vm], vy = vertices[vp+1] - vertices[vm+1], vz = vertices[vp+2] - vertices[vm+2];
        vertices.set(normalize(vy*uz-vz*uy, vz*ux-vx*uz, vx*uy-vy*ux), p + 3);
        if (ring === RINGS || side === SIDES) continue;
        const a = row + side, b = a + 1, c = a + ringSize, d = c + 1;
        indices[cursor++] = a; indices[cursor++] = b; indices[cursor++] = c;
        indices[cursor++] = b; indices[cursor++] = d; indices[cursor++] = c;
      }
    }
    return { vertices, indices };
  }

  // The fallback shares the parametric surface with the GPU. A smaller mesh and
  // a fixed pixel budget keep the software depth buffer inexpensive to update.
  function prepareFallback(canvas, mesh) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return null;
    const surface = document.createElement('canvas');
    const raster = surface.getContext('2d', { alpha: true });
    const rows = RINGS / 2, cols = SIDES;
    const points = [], triangles = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const offset = ((i * 2) * (SIDES + 1) + j) * STRIDE;
        const v = mesh.vertices.subarray(offset, offset+STRIDE);
        points.push({x:v[0], y:v[1], z:v[2], nx:v[3], ny:v[4], nz:v[5], u:v[6], v:v[7],
          sx:0, sy:0, depth:0, r:0, g:0, b:0});
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const k = i*(cols+1)+j, a=points[k], b=points[k+1], c=points[k+cols+1], d=points[k+cols+2];
        triangles.push([a,b,c], [b,d,c]);
      }
    }
    const scene = { ctx, mesh, surface, raster, points, triangles, image:null, depth:null, width:0, height:0 };
    fallbackScenes.set(canvas, scene);
    return scene;
  }

  function shadeVertex(p, x, y, nz) {
    const n = Math.max(0,nz);
    const diffuse = Math.max(0, -0.45*x + 0.74*y + 0.5*n);
    const fresnel = (1-n)**2.2;
    const rx = 2*n*x, ry = 2*n*y, rz = 2*n*n-1;
    const primary = Math.exp(-((0.66*rx+0.74*ry-0.3)**2)/0.016) * (0.40+0.60*Math.max(0,rz));
    const blue = Math.exp(-((ry-0.35*rx+0.52)**2)/0.040);
    const silver = Math.exp(-((0.72*rx-0.55*ry+0.42)**2)/0.006) * Math.max(0,ry+0.18);
    const ridge = Math.abs(Math.cos(TAU*p.v)) ** 48;
    const shine = primary*0.94 + silver*0.87 + ridge*(0.09+diffuse*0.22);
    p.r = 6+16*diffuse+35*fresnel+178*shine+11*blue;
    p.g = 13+32*diffuse+69*fresnel+192*shine+37*blue;
    p.b = 47+72*diffuse+120*fresnel+130*shine+100*blue;
  }

  function rasterTriangle(scene, a, b, c) {
    const abx = b.sx-a.sx, aby = b.sy-a.sy;
    const acx = c.sx-a.sx, acy = c.sy-a.sy;
    const area = abx*acy-aby*acx;
    if (area >= -0.00001) return;
    const {width:w,height:h,depth:buffer} = scene, pixels = scene.image.data;
    const left = Math.max(0, Math.ceil(Math.min(a.sx,b.sx,c.sx)-0.5));
    const top = Math.max(0, Math.ceil(Math.min(a.sy,b.sy,c.sy)-0.5));
    const right = Math.min(w-1, Math.floor(Math.max(a.sx,b.sx,c.sx)-0.5));
    const bottom = Math.min(h-1, Math.floor(Math.max(a.sy,b.sy,c.sy)-0.5));
    const ax = acy/area, ay = -acx/area, bx = -aby/area, by = abx/area;
    const z1=b.depth-a.depth, z2=c.depth-a.depth, u1=b.u-a.u, u2=c.u-a.u, v1=b.v-a.v, v2=c.v-a.v;
    for (let y=top; y<=bottom; y++) {
      let wb=(left+0.5-a.sx)*ax+(y+0.5-a.sy)*ay, wc=(left+0.5-a.sx)*bx+(y+0.5-a.sy)*by;
      let index=y*w+left;
      for (let x=left; x<=right; x++,index++,wb+=ax,wc+=bx) {
        if (wb < 0 || wc < 0 || wb+wc > 1) continue;
        const z = a.depth+wb*z1+wc*z2;
        if (z <= buffer[index]) continue;
        buffer[index] = z;
        // Two sets of engraved paths follow the surface through each crossing.
        const u=(a.u+wb*u1+wc*u2)*98, v=(a.v+wb*v1+wc*v2)*22;
        const ring = Math.max(0, 1-Math.abs(u-Math.round(u))/0.12);
        const thread = Math.max(0, 1-Math.abs(v-Math.round(v))/0.055);
        const etch=(ring*0.8+thread*0.56)*(0.48+Math.max(0,z)*0.25);
        const channel=index*4;
        if (scene.grid) {
          const line = Math.min(1,ring + thread);
          pixels[channel] = 3 + 86 * line;
          pixels[channel+1] = 9 + 156 * line;
          pixels[channel+2] = 24 + 221 * line;
          pixels[channel+3] = 255;
          continue;
        }
        pixels[channel] = a.r+wb*(b.r-a.r)+wc*(c.r-a.r)+51*etch;
        pixels[channel+1] = a.g+wb*(b.g-a.g)+wc*(c.g-a.g)+80*etch;
        pixels[channel+2] = a.b+wb*(b.b-a.b)+wc*(c.b-a.b)+88*etch;
        pixels[channel+3] = 255;
      }
    }
  }

  function drawSculptureFallback(canvas, mesh, state) {
    let scene = fallbackScenes.get(canvas);
    if (!scene || scene.mesh !== mesh) scene = prepareFallback(canvas, mesh);
    if (!scene || !canvas.width || !canvas.height) return;
    const scale = Math.min(1, 650/Math.max(canvas.width,canvas.height));
    const w = Math.max(1,Math.round(canvas.width*scale)), h = Math.max(1,Math.round(canvas.height*scale));
    if (scene.width !== w || scene.height !== h) {
      scene.width = scene.surface.width = w;
      scene.height = scene.surface.height = h;
      scene.image = scene.raster.createImageData(w,h);
      scene.depth = new Float32Array(w*h);
    }
    const {ctx,points,triangles} = scene;
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw), cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    const focal = Math.min(w,h)*0.305*(state.zoom ?? 1)*CAMERA_Z;
    for (const p of points) {
      const x = cy*p.x+sy*p.z, rz=cy*p.z-sy*p.x;
      const y = cp*p.y-sp*rz;
      p.depth = sp*p.y+cp*rz;
      const k = focal/(CAMERA_Z-p.depth);
      p.sx = w*0.5+k*x; p.sy = h*0.5-k*y;
      const nx = cy*p.nx+sy*p.nz, nz=cy*p.nz-sy*p.nx;
      shadeVertex(p,nx,cp*p.ny-sp*nz,sp*p.ny+cp*nz);
    }
    scene.grid = state.unwind > 0.5;
    scene.depth.fill(-Infinity);
    scene.image.data.fill(0);
    for (const [a,b,c] of triangles) rasterTriangle(scene,a,b,c);
    scene.raster.putImageData(scene.image,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(scene.surface,0,0,canvas.width,canvas.height);
  }

  window.makeSculptureMesh = makeSculptureMesh;
  window.drawSculptureFallback = drawSculptureFallback;
})();
