(() => {
  // Studio lights, engraving and transmission are evaluated at the mesh surface.
  const shader = `
    override amber: bool = false;
    struct Camera {
      rotation: vec4f, // cos(yaw), sin(yaw), cos(pitch), sin(pitch)
      projection: vec4f, // horizontal scale, vertical scale, camera distance, construction view
    }
    @group(0) @binding(0) var<uniform> camera: Camera;

    struct Vertex {
      @location(0) position: vec3f,
      @location(1) normal: vec3f,
      @location(2) uv: vec2f,
    }
    struct Surface {
      @builtin(position) clip: vec4f,
      @location(0) point: vec3f,
      @location(1) normal: vec3f,
      @location(2) uv: vec2f,
    }

    fn orient(v: vec3f) -> vec3f {
      let r = camera.rotation;
      let z = -r.y * v.x + r.x * v.z;
      return vec3f(r.x * v.x + r.y * v.z, r.z * v.y - r.w * z, r.w * v.y + r.z * z);
    }

    @vertex fn vertex(input: Vertex) -> Surface {
      let p = orient(input.position);
      let depth = camera.projection.z - p.z;
      var out: Surface;
      // 0.2 near plane, infinite far plane. z/w grows with depth.
      out.clip = vec4f(camera.projection.xy * p.xy, depth - 0.2, depth);
      out.point = p;
      out.normal = orient(input.normal);
      out.uv = input.uv;
      return out;
    }

    // A curved rectangular strip light in the gallery ceiling.
    fn softbox(ray: vec3f, direction: vec3f, axis: vec3f, size: vec2f) -> f32 {
      let facing = dot(ray, direction);
      let side = normalize(cross(direction, axis));
      let up = cross(side, direction);
      let uv = abs(vec2f(dot(ray, side), dot(ray, up))) / max(facing, 0.01);
      let edge = max(uv.x / size.x, uv.y / size.y);
      return (1.0 - smoothstep(0.77, 1.08, edge)) * step(0.0, facing);
    }

    fn studio(d: vec3f) -> vec3f {
      let sky = smoothstep(-0.42, 0.94, d.y);
      var light = mix(vec3f(0.0015, 0.003, 0.016), vec3f(0.028, 0.080, 0.34), sky);
      let broad = pow(max(0.0, dot(d, normalize(vec3f(-0.68, 0.45, 0.58)))), 3.5);
      light += vec3f(0.10, 0.22, 1.3) * broad;
      // Neutral strips in the reflected environment separate the blue from the black.
      light += vec3f(2.7, 3.2, 3.9) * softbox(d, normalize(vec3f(-0.55, 0.78, 0.45)),
        vec3f(0.95, 0.15, 0.2), vec2f(0.115, 1.45));
      light += vec3f(0.42, 0.93, 2.9) * softbox(d, normalize(vec3f(0.94, 0.18, -0.28)),
        vec3f(0.05, 0.99, 0.06), vec2f(0.22, 1.35));
      light += vec3f(1.25, 1.6, 2.3) * softbox(d, normalize(vec3f(-0.88, -0.25, -0.24)),
        vec3f(0.02, 0.96, 0.22), vec2f(0.047, 1.26));
      light += vec3f(1.55, 0.62, 0.17) * softbox(d, normalize(vec3f(0.24, -0.79, 0.66)),
        vec3f(0.9, 0.08, -0.08), vec2f(0.038, 0.37));
      return light;
    }

    // Derivative filtering prevents subpixel engraving from shimmering in motion.
    fn ruled(x: f32, halfWidth: f32) -> f32 {
      let w = max(fwidth(x), 0.001);
      let d = abs(fract(x + 0.5) - 0.5);
      return (1.0 - smoothstep(max(0.0, halfWidth - 0.5 * w), halfWidth + 0.5 * w, d))
        * (1.0 - smoothstep(0.40, 0.95, w));
    }

    @fragment fn fragment(input: Surface) -> @location(0) vec4f {
      let v = normalize(vec3f(0.0, 0.0, camera.projection.z) - input.point);
      let n = normalize(input.normal);
      let facing = clamp(dot(n, v), 0.0, 1.0);
      let r = reflect(-v, n);
      let transmission = refract(-v, n, 0.65);
      let internal = reflect(transmission, normalize(n + vec3f(0.23, -0.38, -0.14)));
      let fresnel = 0.17 + 0.83 * pow(1.0 - facing, 3.1);
      let core = vec3f(0.003, 0.022, 0.245) * (0.40 + 0.60 * facing);
      let absorbed = studio(internal) * vec3f(0.017, 0.13, 1.15);
      let sideLight = pow(1.0 - facing, 4.0) * vec3f(0.15, 0.55, 1.05);
      // The secondary reflection is dispersed slightly across the glass edge.
      let spread = vec3f(0.012, -0.01, 0.0) * (0.4 + 1.4 * fresnel);
      let env = studio(r);
      let split = vec3f(studio(normalize(r + spread)).r, env.g, studio(normalize(r - spread)).b);
      var color = core + absorbed * (1.0 - fresnel) + split * (0.37 + 0.63 * fresnel) + sideLight;
      if (amber) {
        let bronze = vec3f(0.12, 0.032, 0.005) * (0.27 + facing * 0.73);
        let honey = studio(internal).b * vec3f(0.98, 0.27, 0.018);
        let gold = split.b * vec3f(1.23, 0.62, 0.12);
        let silver = smoothstep(1.0, 3.4, dot(split, vec3f(0.25, 0.48, 0.27)));
        let gilding = mix(gold, split * vec3f(1.32, 1.02, 0.75), silver);
        let amberRim = pow(1.0 - facing, 3.7) * vec3f(1.18, 0.72, 0.28);
        color = bronze + honey * (1.0 - fresnel) + gilding * (0.32 + 0.68 * fresnel) + amberRim;
      }

      let u = input.uv.x;
      let t = input.uv.y;
      let along = ruled(t * 44.0, 0.046);
      let around = ruled(u * 118.0, 0.045);
      let seam = ruled(t * 4.0, 0.012);
      let engraving = along * 0.082 + around * 0.024 + seam * 0.095;
      let etchColor = select(vec3f(0.50, 0.89, 1.3), vec3f(1.3, 0.96, 0.5), amber);
      color += engraving * etchColor * (0.28 + 0.72 * (1.0 - facing));
      let metalRail = ruled(t * 2.0, 0.009);
      color = mix(color, color + vec3f(0.09, 0.11, 0.13) + env * 0.45, metalRail * 0.7);
      let weave = max(ruled(t * 16.0, 0.06), ruled(u * 100.0, 0.055));
      let wire = select(vec3f(0.28, 0.72, 1.32), vec3f(1.30, 0.69, 0.25), amber);
      let ground = select(vec3f(0.004, 0.011, 0.025), vec3f(0.02, 0.009, 0.004), amber);
      let diagram = ground + wire *
        ((0.20 + 0.65 * facing) * weave + 0.34 * pow(1.0 - facing, 4.0));
      color = mix(color, diagram, clamp(camera.projection.w, 0.0, 1.0));
      let display = pow(color / (color + vec3f(0.64)), vec3f(0.455));
      return vec4f(display, 1.0);
    }
  `;

  function upload(device, array, usage, label) {
    const buffer = device.createBuffer({ label, size: array.byteLength, usage, mappedAtCreation: true });
    new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
    buffer.unmap();
    return buffer;
  }

  window.startSculptureGPU = async function startSculptureGPU(canvas, mesh) {
    if (!navigator.gpu) throw new Error('WebGPU is unavailable');
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('No WebGPU adapter');
    const device = await adapter.requestDevice();
    let context;
    let closed = false;
    let colorTarget;
    let depthTarget;
    const lost = device.lost.then(info => {
      closed = true;
      return info;
    });

    try {
      const format = navigator.gpu.getPreferredCanvasFormat();
      const module = device.createShaderModule({ label: 'Threefold · cobalt glass', code: shader });
      const samples = 4;
      const pipeline = await device.createRenderPipelineAsync({
        label: 'Threefold · indexed crystal surface', layout: 'auto',
        vertex: {
          module, entryPoint: 'vertex',
          buffers: [{ arrayStride: 32, attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },
            { shaderLocation: 1, offset: 12, format: 'float32x3' },
            { shaderLocation: 2, offset: 24, format: 'float32x2' },
          ] }],
        },
        fragment: { module, entryPoint: 'fragment', constants: { amber: mesh.material === 'amber' }, targets: [{ format }] },
        primitive: { topology: 'triangle-list', cullMode: 'back' },
        depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
        multisample: { count: samples },
      });
      context = canvas.getContext('webgpu');
      if (!context) throw new Error('WebGPU canvas context unavailable');
      context.configure({ device, format, alphaMode: 'premultiplied' });

      const vertexBuffer = upload(device, mesh.vertices, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST, 'Sculpture vertices');
      const indexBuffer = upload(device, mesh.indices, GPUBufferUsage.INDEX, 'Threefold · triangles');
      const values = new Float32Array(8);
      const uniforms = device.createBuffer({ label: 'Camera', size: values.byteLength,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const bindings = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: uniforms } }] });
      let w = 0;
      let h = 0;
      let colorView;
      let depthView;
      // Parameter edits preserve all triangle indices and the vertex layout.
      function updateVertices(vertices) {
        if (vertices.byteLength !== vertexBuffer.size) throw new RangeError('Vertex buffer size changed.');
        if (!closed) device.queue.writeBuffer(vertexBuffer, 0, vertices);
      }

      function draw({ yaw = 0, pitch = 0, zoom = 1, unwind = 0 } = {}) {
        if (closed) return;
        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;
        if (!cw || !ch) return;
        // Cap attachment memory even on high-density, full-screen displays.
        const ratio = Math.min(window.devicePixelRatio || 1, 2, 1600 / Math.max(cw, ch));
        const width = Math.max(1, Math.round(cw * ratio));
        const height = Math.max(1, Math.round(ch * ratio));
        if (w !== width || h !== height) {
          w = canvas.width = width;
          h = canvas.height = height;
          colorTarget?.destroy();
          depthTarget?.destroy();
          const attachment = { size: [w, h], sampleCount: samples, usage: GPUTextureUsage.RENDER_ATTACHMENT };
          colorTarget = device.createTexture({ ...attachment, format });
          depthTarget = device.createTexture({ ...attachment, format: 'depth24plus' });
          colorView = colorTarget.createView();
          depthView = depthTarget.createView();
        }

        const distance = 5.5;
        const scale = Math.min(w, h) * 0.61 * distance * zoom;
        values.set([Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch),
          scale / w, scale / h, distance, unwind]);
        device.queue.writeBuffer(uniforms, 0, values);
        const encoder = device.createCommandEncoder({ label: 'Threefold · frame' });
        const pass = encoder.beginRenderPass({
          colorAttachments: [{ view: colorView, resolveTarget: context.getCurrentTexture().createView(),
            loadOp: 'clear', storeOp: 'discard', clearValue: [0, 0, 0, 0] }],
          depthStencilAttachment: { view: depthView, depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 },
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindings);
        pass.setVertexBuffer(0, vertexBuffer);
        pass.setIndexBuffer(indexBuffer, 'uint32');
        pass.drawIndexed(mesh.indices.length);
        pass.end();
        device.queue.submit([encoder.finish()]);
      }

      function destroy() {
        if (closed) return;
        closed = true;
        context.unconfigure();
        device.destroy();
      }
      return { draw, updateVertices, destroy, lost };
    } catch (error) {
      context?.unconfigure();
      device.destroy();
      throw error;
    }
  };
})();
