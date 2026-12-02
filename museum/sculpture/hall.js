(() => {
  'use strict';

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

  function installBloomExperiment(applyTurn) {
    const form = document.getElementById('bloom-experiment');
    if (!form) return;
    const input = document.getElementById('bloom-turn');
    const restore = document.getElementById('bloom-restore');
    const status = document.getElementById('bloom-status');
    const original = Number(input.defaultValue);
    let applied = original;

    function apply(value) {
      if (applied !== value) applyTurn(value);
      applied = value;
      input.value = String(value);
      input.removeAttribute('aria-invalid');
      const degrees = Number((180 / value).toFixed(2));
      status.textContent = `Each frame turns ${degrees}° from the previous one.`;
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      const value = Number(input.value);
      if (!/^\d+$/.test(input.value) || !Number.isInteger(value) || value < 2 || value > 180) {
        input.setAttribute('aria-invalid', 'true');
        status.textContent = `Enter a whole number from 2 to 180. The sculpture is using ${applied}.`;
        input.focus();
        return;
      }
      apply(value);
    });

    input.addEventListener('input', () => {
      input.removeAttribute('aria-invalid');
      status.textContent = `The sculpture is using ${applied}. Apply to preview your edit.`;
    });
    restore.addEventListener('click', () => apply(original));
  }

  function install(figure) {
    const isBloom = figure.dataset.art === 'bloom';
    const stage = figure.querySelector('.object-space');
    const hardware = figure.querySelector('.hardware');
    const soft = figure.querySelector('.soft');
    const spin = figure.querySelector('.spin');
    const mode = figure.querySelector('.mode');
    const angle = figure.querySelector('.angle');
    const fallback = isBloom ? window.drawBloomFallback : window.drawSculptureFallback;
    const initialPitch = isBloom ? 0.43 : -0.18;
    const state = { yaw: isBloom ? 0.31 : 0.21, pitch: initialPitch, zoom: isBloom ? 1.02 : 1.09, unwind: 0 };
    let mesh = isBloom ? window.makeBloomMesh() : window.makeSculptureMesh();
    let renderer, pointer;
    let dirty = true, visible = false, initialized = false, disposed = false;
    let running = !motionPreference.matches;
    let frame = 0, last = 0, lastPaint = 0;

    function syncSpin() {
      spin.textContent = running ? 'Pause' : 'Rotate';
      spin.setAttribute('aria-pressed', String(!running));
      spin.setAttribute('aria-label', running ? 'Pause rotation' : 'Resume rotation');
    }

    function schedule() {
      if (!frame && visible && !document.hidden && !disposed) frame = requestAnimationFrame(paint);
    }

    function invalidate() {
      dirty = true;
      schedule();
    }

    function drawSoftware() {
      const width = Math.max(1, Math.round(stage.clientWidth));
      const height = Math.max(1, Math.round(stage.clientHeight));
      if (soft.width !== width || soft.height !== height) {
        soft.width = width;
        soft.height = height;
      }
      fallback(soft, mesh, state);
    }

    function paint(now) {
      frame = 0;
      if (!mesh || !visible || document.hidden || disposed) { last = 0; return; }
      const moving = running && !pointer;
      const elapsed = last ? Math.min(64, now-last) : 0;
      last = now;
      if (moving) state.yaw += elapsed * 0.00010;
      if (dirty || (moving && now-lastPaint >= (renderer ? 16 : 40))) {
        if (renderer) {
          renderer.draw(state);
        } else {
          drawSoftware();
        }
        lastPaint = now;
        dirty = false;
      }
      if (moving) schedule();
    }

    function setFallback() {
      renderer = null;
      figure.dataset.renderer = 'canvas2d';
      hardware.hidden = true;
      soft.hidden = false;
      invalidate();
    }

    async function initialize() {
      initialized = true;
      try {
        const startingMesh = mesh;
        const engine = await window.startSculptureGPU(hardware, startingMesh);
        if (disposed) { engine.destroy(); return; }
        if (mesh !== startingMesh) engine.updateVertices(mesh.vertices);
        renderer = engine;
        hardware.hidden = false;
        engine.draw(state);
        soft.hidden = true;
        figure.dataset.renderer = 'webgpu';
        mode.disabled = false;
        engine.lost.then(() => {
          if (!disposed && renderer === engine) setFallback();
        });
        invalidate();
      } catch {
        setFallback();
      }
    }

    if (isBloom) {
      installBloomExperiment(value => {
        mesh = window.makeBloomMesh(value);
        renderer?.updateVertices(mesh.vertices);
        invalidate();
      });
    }

    function turn(dx,dy) {
      state.yaw += dx;
      state.pitch = Math.min(1.55, Math.max(-1.55,state.pitch + dy));
      angle?.setAttribute('aria-pressed','false');
      invalidate();
    }

    stage.addEventListener('pointerdown', e => {
      if (pointer || e.button !== 0) return;
      pointer = {id:e.pointerId,x:e.clientX,y:e.clientY};
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove',e => {
      if (pointer?.id !== e.pointerId) return;
      turn((e.clientX-pointer.x)*0.011,(e.clientY-pointer.y)*0.009);
      pointer.x=e.clientX; pointer.y=e.clientY;
    });
    stage.addEventListener('lostpointercapture',e => {
      if (pointer?.id !== e.pointerId) return;
      pointer=null; last=0; schedule();
    });
    stage.addEventListener('keydown',e => {
      const directions = {ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,-.14],ArrowDown:[0,.14]};
      if (e.key in directions) { e.preventDefault(); turn(...directions[e.key]); }
    });
    spin.addEventListener('click',() => {running=!running;last=0;syncSpin();invalidate();});
    mode.addEventListener('click',() => {
      state.unwind = state.unwind ? 0 : 1;
      mode.setAttribute('aria-pressed',String(Boolean(state.unwind)));
      invalidate();
    });
    angle?.addEventListener('click',() => {
      const overhead = angle.getAttribute('aria-pressed') !== 'true';
      state.pitch = overhead ? 1.55 : initialPitch;
      angle.setAttribute('aria-pressed',String(overhead));
      invalidate();
    });
    motionPreference.addEventListener('change',() => {
      running = !motionPreference.matches;
      last=0; syncSpin(); invalidate();
    });

    new ResizeObserver(invalidate).observe(stage);
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      last = 0;
      if (visible && !initialized) initialize();
      invalidate();
    }).observe(stage);
    document.addEventListener('visibilitychange',() => { last=0; invalidate(); });
    window.addEventListener('pagehide',e => {
      if (!e.persisted) { disposed=true; cancelAnimationFrame(frame); renderer?.destroy(); }
    });
    syncSpin();
    setFallback();
    drawSoftware();
  }

  document.querySelectorAll('[data-art]').forEach(install);
})();
