/* A museum-authored bytebeat. The counter, plot and audio share a single sample function. */
(() => {
  const rate = 8000;
  const duration = 6;
  // At sample 3072 the four permitted shifts produce four distinct pitches.
  const windows = [3072, 0];
  const mounts = new WeakMap();
  let activeStop;

  function sample(t, shift) {
    return ((t * (3 + ((t >> shift) & 3))) ^ (t >> 5)) & 255;
  }

  function mountSound(container) {
    mounts.get(container)?.();
    container.innerHTML = `
      <section class="bytebench" aria-label="Bytebeat listening bench">
        <div class="bytebench-score"><span>Original museum score · 8,000 samples/s</span>
          <code>((t * (3 + ((t &gt;&gt; <input type="number" inputmode="numeric" min="9" max="12" step="1" value="11" aria-label="Pitch-step shift, 9 to 12">) &amp; 3))) ^ (t &gt;&gt; 5)) &amp; 255</code>
        </div>
        <p data-detail aria-live="polite"></p>
        <figure><svg viewBox="0 0 600 108" preserveAspectRatio="none" role="img" aria-label="Waveform of 256 successive sample heights"><path d="M0 8H600 M0 54H600 M0 100H600 M150 0V108 M300 0V108 M450 0V108" stroke="#405044" stroke-dasharray="3 5" fill="none"/><path data-wave fill="none" stroke="#d3ff76" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg><figcaption data-caption></figcaption></figure>
        <div class="bytebench-controls"><label>Inspect samples <select aria-label="Waveform sample window"><option value="0">Pitch change · 3072–3327</option><option value="1">Opening · 0–255</option></select></label>
        <button type="button" data-play>Play 6 seconds</button><button type="button" data-stop disabled>Stop</button></div>
        <p class="bytebench-status" role="status">Silent preview.</p>
      </section>`;
    // The component also mounts on the standalone, single-file offline edition.
    if (!document.querySelector('style[data-bytebench]')) {
      const style = document.createElement('style');
      style.dataset.bytebench = '';
      style.textContent = `
        .bytebench{color:#ecefdd;font:14px/1.5 var(--sans,system-ui);min-width:0}
        .bytebench .bytebench-score{background:#151b17;border:1px solid #4a5940;border-left:2px solid #caff65;padding:.8em 1em}
        .bytebench-score span,.bytebench figcaption,.bytebench-status{font:12px/1.6 var(--mono,monospace);color:#c0cbb6}
        .bytebench code{display:block;overflow-wrap:anywhere;margin-top:.6em;color:#edf5dd;font:14px/2.4 var(--mono,monospace)}
        .bytebench :is(input,select,button){font:inherit;color:#e4efcd;border:1px solid #72805f;border-radius:3px;background:#20281e}
        .bytebench input{width:4em;padding:.16em .35em;color:#d3ff76}
        .bytebench figure{margin:.8rem 0}
        .bytebench svg{display:block;width:100%;height:88px;background:#111814;border:1px solid #485540;box-sizing:border-box}
        .bytebench figcaption{padding-top:.35em}
        .bytebench .bytebench-controls{display:flex;gap:.65em;align-items:center;flex-wrap:wrap}
        .bytebench .bytebench-controls :is(select,button){padding:.42em .65em}
        .bytebench button{cursor:pointer}.bytebench button:disabled{opacity:.6;cursor:default}
        .bytebench :is(input,select,button):focus-visible{outline:2px solid #d3ff76;outline-offset:2px}
        .bytebench p{margin:.65em 0}.bytebench-status{min-height:1.5em}`;
      document.head.append(style);
    }
    const view = container.querySelector('.bytebench');
    const field = view.querySelector('input');
    const select = view.querySelector('select');
    const play = view.querySelector('[data-play]');
    const stop = view.querySelector('[data-stop]');
    const status = view.querySelector('[role=status]');
    const caption = view.querySelector('[data-caption]');
    const detail = view.querySelector('[data-detail]');
    const Context = window.AudioContext || window.webkitAudioContext;
    const listeners = new AbortController();
    const options = {signal: listeners.signal};
    let shift = 11;
    let session;

    function valid() {
      const value = field.valueAsNumber;
      return Number.isInteger(value) && value >= 9 && value <= 12;
    }
    function paint() {
      const first = windows[Number(select.value)] ?? 0;
      const heights = Array.from({length: 256}, (_, i) => sample(first+i, shift));
      const points = heights.map((v,i) => (i ? 'L' : 'M') + (600*i/255).toFixed(1) + ' ' + (100-92*v/255).toFixed(1));
      view.querySelector('[data-wave]').setAttribute('d', points.join(' '));
      caption.textContent = `Samples ${first}–${first + 255} · first four heights: ${heights.slice(0,4).join(', ')} (out of 255).`;
      detail.textContent = `The pitch changes every ${2**shift} samples (${2**shift / rate * 1000} ms). Enter a shift from 9 to 12 to change how long each pitch lasts.`;
    }
    function end(message) {
      if (!session) return;
      const current = session;
      session = undefined;
      if (activeStop === stopElsewhere) activeStop = undefined;
      if (current.source) {
        current.source.onended = null;
        current.source.stop();
        current.source.disconnect();
      }
      current.context.close().catch(() => {});
      play.disabled = !valid() || !Context;
      stop.disabled = true;
      status.textContent = message;
    }
    function stopElsewhere() { end('Playback stopped.'); }
    async function start() {
      if (!valid() || !Context || document.hidden || session) return;
      activeStop?.();
      let current;
      try {
        current = {context: new Context(), source: null};
        session = current;
        activeStop = stopElsewhere;
        play.disabled = true;
        stop.disabled = false;
        status.textContent = 'Starting sound…';
        await current.context.resume();
        if (session !== current) return;
        const buffer = current.context.createBuffer(1, rate * duration, rate);
        const data = buffer.getChannelData(0);
        for (let t = 0; t < data.length; ++t) {
          const fade = Math.min(1, t / 120, (data.length - 1 - t) / 320);
          data[t] = ((sample(t, shift) - 127.5) / 127.5) * .055 * fade;
        }
        const source = current.context.createBufferSource();
        source.buffer = buffer;
        source.connect(current.context.destination);
        source.start();
        current.source = source;
        source.onended = () => { if (session === current) end('Six-second phrase complete.'); };
        status.textContent = 'Playing the six-second phrase.';
      } catch {
        if (current && session !== current) return;
        end('Sound unavailable. Use the waveform to inspect the phrase.');
        status.textContent = 'Sound unavailable. Use the waveform to inspect the phrase.';
      }
    }
    field.addEventListener('input', () => {
      end('Playback stopped.');
      field.setAttribute('aria-invalid', String(!valid()));
      play.disabled = !valid() || !Context;
      if (!valid()) {
        detail.textContent = 'Enter a whole number from 9 to 12. The scope holds the last valid setting.';
        return;
      }
      shift = field.valueAsNumber;
      paint();
    }, options);
    select.addEventListener('change', () => { if (valid()) paint(); }, options);
    play.addEventListener('click', start, options);
    stop.addEventListener('click', stopElsewhere, options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopElsewhere(); }, options);
    window.addEventListener('pagehide', stopElsewhere, options);
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => !entry.isIntersecting)) stopElsewhere();
    });
    observer.observe(view);
    paint();
    if (!Context) {
      play.disabled = true;
      status.textContent = 'Sound unavailable. Use the waveform to inspect the phrase.';
    }
    const cleanup = () => {
      stopElsewhere();
      observer.disconnect();
      listeners.abort();
      mounts.delete(container);
    };
    mounts.set(container, cleanup);
    return cleanup;
  }
  window.mountSound = mountSound;
})();
