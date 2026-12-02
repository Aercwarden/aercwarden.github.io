(() => {
  'use strict';

  // An original OpenType font with seven pixel-art scenes. Its discretionary
  // ligature feature first turns s into the gate, then combines each scene
  // glyph with a or b. The game screen always contains the actual letters.
  const fontData = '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';
  const scenes = {
    s:   { title: 'Two paths from the gate', detail: 'A domed observatory stands on the left. A stone well stands on the right.', actions: ['Visit the dome', 'Visit the well'] },
    sa:  { title: 'Inside the observatory', detail: 'A telescope points through the open roof. Where will you aim it?', actions: ['Find the moon', 'Find the rings'] },
    sb:  { title: 'At the well', detail: 'A rope hangs above the water. Something below catches the light.', actions: ['Raise the bucket', 'Look into the water'] },
    saa: { title: 'A cratered moon', detail: 'Craters dimple a bright disk in the eyepiece.' },
    sab: { title: 'A ringed planet', detail: 'A narrow ring crosses the face of a distant planet.' },
    sba: { title: 'The lost key', detail: 'At the bottom of the bucket lies a brass key.' },
    sbb: { title: 'A moon beneath the water', detail: 'Ripples break the reflection of a crescent moon.' },
  };

  function installStyles() {
    if (document.getElementById('museum-glyph-quest-style')) return;
    const style = document.createElement('style');
    style.id = 'museum-glyph-quest-style';
    style.textContent = `
      @font-face{font-family:MuseumGlyphQuest;src:url(data:font/woff2;base64,${fontData}) format("woff2");font-weight:400;font-style:normal;font-display:swap}
      .glyph-quest{box-sizing:border-box;padding:clamp(14px,3vw,25px);border:1px solid #5c5142;background:#1b1c1c;color:#f2e9d6;font:15px/1.45 system-ui,sans-serif}
      .glyph-quest *{box-sizing:border-box}
      .glyph-quest .quest-heading,.glyph-quest .quest-tape{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      .glyph-quest .quest-heading,.glyph-quest .quest-tape,.glyph-quest button{font:12px/1.35 ui-monospace,Menlo,monospace;letter-spacing:0;text-transform:none}
      .glyph-quest .quest-heading{color:#d6c6b1;margin-bottom:12px}
      .glyph-quest .quest-heading strong{color:#f4c18a;font-weight:600}
      .glyph-quest .quest-screen{container-type:inline-size;display:grid;place-items:center;border:1px solid #6b583e;background:#242320 repeating-linear-gradient(0deg,transparent 0 3px,#ffffff04 3px 4px);padding:8px;margin:0}
      .glyph-quest .quest-glyph{color:#edb775;font:400 clamp(48px,49cqw,155px)/1 MuseumGlyphQuest,monospace;letter-spacing:0;font-variant-ligatures:discretionary-ligatures;font-feature-settings:"dlig" 1;white-space:pre;text-transform:none}
      .glyph-quest .quest-glyph.is-raw{font-feature-settings:"dlig" 0}
      .glyph-quest .quest-tape{margin:9px 0 18px;color:#c8bba8}
      .glyph-quest .quest-tape code{font:600 14px/1 ui-monospace,monospace;color:#fee1ae}
      .glyph-quest .quest-status{min-height:4.1em}
      .glyph-quest .quest-status strong{color:#f3e8d4;font:normal 22px/1.2 Georgia,serif}
      .glyph-quest .quest-detail{display:block;margin:4px 0 10px;color:#cbbfaf;font:14px/1.45 system-ui,sans-serif}
      .glyph-quest .quest-options{display:flex;gap:7px;flex-wrap:wrap}
      .glyph-quest button{appearance:none;position:static;display:inline-flex;align-items:center;justify-content:center;gap:8px;width:auto;height:auto;min-height:40px;margin:0;padding:7px 11px;cursor:pointer;border:1px solid #746653;border-radius:2px;background:#282724;color:#f5e6cd}
      .glyph-quest button:hover{border-color:#f7bf81}
      .glyph-quest button:focus-visible{outline:2px solid #f4c18a;outline-offset:2px}
      .glyph-quest button[hidden]{display:none}
      .glyph-quest .quest-choice kbd{background:#d5a363;color:#201f1d;font:600 11px/1.1 ui-monospace,monospace;padding:3px 5px;border-radius:2px}
      .glyph-quest .quest-heading button,.glyph-quest .quest-tape button{color:#e5c39a;border-color:#544b3f;background:transparent;min-height:34px}
      .glyph-quest .quest-tape button:disabled{color:#988e7f;cursor:default}
      .glyph-quest .quest-note{font:12px/1.45 system-ui,sans-serif;color:#c4b7a5;margin:14px 0 0}
    `;
    document.head.append(style);
  }

  window.mountHumanObject = function mountHumanObject(container) {
    if (!container || container.querySelector('.glyph-quest')) return;
    installStyles();
    const exhibit = document.createElement('section');
    exhibit.className = 'glyph-quest';
    exhibit.setAttribute('aria-label', 'Playable typeface study');
    exhibit.innerHTML = `
      <div class="quest-heading"><strong>The glyph arcade</strong><button type="button" class="quest-toggle" aria-pressed="true">Ligatures on</button></div>
      <div class="quest-screen"><span class="quest-glyph" aria-hidden="true"></span></div>
      <div class="quest-tape"><span>Typed letters <code></code></span><button type="button" class="quest-undo">Undo key</button></div>
      <div class="quest-status" role="status"><strong></strong><span class="quest-detail"></span></div>
      <div class="quest-options" role="group" aria-label="Choose your next key">
        <button type="button" class="quest-choice" data-key="a"><kbd>A</kbd><span></span></button>
        <button type="button" class="quest-choice" data-key="b"><kbd>B</kbd><span></span></button>
        <button type="button" class="quest-replay">Play again</button>
      </div>
      <p class="quest-note">Museum study. Each choice adds a letter. Switch ligatures off to see what you actually typed.</p>
    `;
    const glyph = exhibit.querySelector('.quest-glyph');
    const tape = exhibit.querySelector('code');
    const title = exhibit.querySelector('.quest-status strong');
    const detail = exhibit.querySelector('.quest-detail');
    const choices = Array.from(exhibit.querySelectorAll('.quest-choice'));
    const undo = exhibit.querySelector('.quest-undo');
    const replay = exhibit.querySelector('.quest-replay');
    const toggle = exhibit.querySelector('.quest-toggle');
    let sequence = 's';
    let shaped = true;

    function render() {
      const scene = scenes[sequence];
      glyph.textContent = sequence;
      glyph.classList.toggle('is-raw', !shaped);
      tape.textContent = sequence;
      title.textContent = scene.title;
      detail.textContent = scene.detail;
      toggle.textContent = shaped ? 'Ligatures on' : 'Ligatures off';
      toggle.setAttribute('aria-pressed', String(shaped));
      undo.disabled = sequence.length === 1;
      replay.hidden = Boolean(scene.actions);
      choices.forEach((button, i) => {
        button.hidden = !scene.actions;
        if (scene.actions) button.querySelector('span').textContent = scene.actions[i];
      });
    }

    function choose(key) {
      if (!['a', 'b'].includes(key) || !scenes[sequence + key]) return;
      sequence += key;
      render();
      if (!replay.hidden) replay.focus({ preventScroll: true });
    }
    choices.forEach(button => button.addEventListener('click', () => choose(button.dataset.key)));
    undo.addEventListener('click', () => {
      sequence = sequence.slice(0, -1);
      render();
      if (undo.disabled) choices[0].focus({ preventScroll: true });
    });
    replay.addEventListener('click', () => {
      sequence = 's';
      render();
      choices[0].focus({ preventScroll: true });
    });
    toggle.addEventListener('click', () => {
      shaped = !shaped;
      render();
    });
    exhibit.addEventListener('keydown', event => {
      if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
      const key = event.key.toLowerCase();
      if (key === 'a' || key === 'b') {
        event.preventDefault();
        choose(key);
      }
    });
    render();
    container.append(exhibit);
  };
})();
