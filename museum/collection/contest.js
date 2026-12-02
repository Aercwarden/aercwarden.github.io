(() => {
  'use strict';

  // The number of underscores on each successive line of Westley's 1988 listing.
  const sourceRows = [4, 9, 12, 14, 15, 15, 16, 16, 16, 16, 15, 15, 14, 12, 8, 4];
  const cases = [
    { label: '1988 listing', rows: sourceRows },
    { label: '8 × 8 grid', rows: sampleCircle(8) },
    { label: '32 × 32 grid', rows: sampleCircle(32) }
  ];

  function sampleCircle(diameter) {
    const radius = diameter / 2;
    return Array.from({ length: diameter }, (_, y) => {
      const dy = y + 0.5 - radius;
      let count = 0;
      for (let x = 0; x < diameter; x++) {
        const dx = x + 0.5 - radius;
        if (dx * dx + dy * dy <= radius * radius) count++;
      }
      return count;
    });
  }

  function makeDrawing(rows, alignRows) {
    const size = 192;
    const pitch = size / rows.length;
    const side = pitch * 0.78;
    const first = [];
    const rest = [];
    const guides = [];
    rows.forEach((count, y) => {
      const start = alignRows ? 0 : (rows.length - count) / 2;
      const top = 24 + (y + 0.11) * pitch;
      if (alignRows) guides.push('M27 ' + (top + side / 2) + 'h192');
      for (let i = 0; i < count; i++) {
        const left = 27 + (start + i + 0.11) * pitch;
        const tile = 'M' + left + ' ' + top + 'h' + side + 'v' + side + 'h-' + side + 'z';
        (i === 0 ? first : rest).push(tile);
      }
    });
    const outline = alignRows
      ? '<path d="' + guides.join('') + '" stroke="#253d60" stroke-width=".6"/>'
      : '<circle cx="123" cy="120" r="96" fill="none" stroke="#4f719f" stroke-width="1" stroke-dasharray="2 5"/>';
    return '<svg viewBox="0 0 250 242" aria-hidden="true" focusable="false">' +
      '<path d="M24 19H17V26 M222 19H229V26 M17 214V221H24 M229 214V221H222" fill="none" stroke="#819abc"/>' +
      outline + '<path fill="#538de3" d="' + rest.join('') + '"/>' +
      '<path fill="#f7de9e" d="' + first.join('') + '"/></svg>';
  }

  const styles = `
    .cw-instrument{--cw-bg:#0d1a2d;--cw-line:#3b506d;--cw-ink:#f7ead0;--cw-sky:#afd0fb;
      color:var(--cw-ink);font-family:var(--sans,system-ui,sans-serif);max-width:740px;min-width:0;
      background:var(--cw-bg);border:1px solid var(--cw-line);padding:clamp(12px,3vw,24px);box-sizing:border-box}
    .cw-instrument *{box-sizing:border-box}
    .cw-instrument .cw-head{display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid var(--cw-line);padding-bottom:12px}
    .cw-instrument .cw-head strong{font-family:var(--serif,Georgia,serif);font-weight:500;font-size:clamp(19px,2.3vw,28px);line-height:1.1}
    .cw-instrument .cw-head span,.cw-instrument .cw-number-label,.cw-instrument .cw-key,.cw-instrument .cw-status,.cw-instrument button,.cw-instrument .cw-formula{font-family:var(--mono,ui-monospace,monospace)}
    .cw-instrument .cw-head span,.cw-instrument .cw-number-label{font-size:10px;line-height:1.35;color:var(--cw-sky);letter-spacing:.07em;text-transform:uppercase}
    .cw-instrument .cw-readout{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 16px;padding:8px 0 14px}
    .cw-instrument .cw-figure{flex:1 1 150px;max-width:270px;min-width:0;margin:0}
    .cw-instrument svg{display:block;width:100%;height:auto;max-height:255px}
    .cw-instrument .cw-numbers{flex:1 1 126px;min-width:0}
    .cw-instrument .cw-value{color:var(--cw-ink);font:normal clamp(36px,5.5vw,68px)/1.03 var(--serif,Georgia,serif);letter-spacing:-.045em;margin:4px 0 10px;font-variant-numeric:tabular-nums}
    .cw-instrument .cw-formula{font-size:clamp(11px,1.3vw,16px);line-height:1.4;color:var(--cw-sky)}
    .cw-instrument .cw-key{margin:6px 0 0;font-size:11px;line-height:1.5;color:#d5deec}
    .cw-instrument .cw-key i{display:inline-block;height:8px;width:8px;margin-right:6px;background:#f7de9e}
    .cw-instrument .cw-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding-top:12px;border-top:1px solid var(--cw-line)}
    .cw-instrument button{appearance:none;background:transparent;color:var(--cw-sky);border:1px solid var(--cw-line);border-radius:2px;padding:9px 10px;font-size:11px;line-height:1.3;cursor:pointer}
    .cw-instrument button[aria-pressed=true]{background:#d6e9ff;border-color:#d6e9ff;color:#10223a}
    .cw-instrument button:focus-visible{outline:2px solid #f7de9e;outline-offset:3px}
    .cw-instrument .cw-align{margin-left:auto}
    .cw-instrument .cw-status{font-size:12px;line-height:1.55;color:#d7dfeb;margin:12px 0 0}
    @media(max-width:560px){.cw-instrument .cw-align{margin-left:0}}
  `;

  window.mountContest = function mountContest(container) {
    if (!container || container.querySelector('.cw-instrument')) return;
    const desk = document.createElement('div');
    desk.className = 'cw-instrument';
    desk.innerHTML =
      '<style>' + styles + '</style>' +
      '<div class="cw-head"><strong>Measure the listing</strong><span>IOCCC / 1988</span></div>' +
      '<div class="cw-readout"><figure class="cw-figure"></figure>' +
        '<div class="cw-numbers"><div class="cw-number-label">Estimate of π</div><div class="cw-value"></div>' +
        '<div class="cw-formula"></div><p class="cw-key"><i aria-hidden="true"></i>First mark of each row</p></div></div>' +
      '<div class="cw-actions" role="group" aria-label="Choose a circle to measure">' +
        cases.map(entry => '<button type="button">' + entry.label + '</button>').join('') +
        '<button type="button" class="cw-align" aria-pressed="false">Align rows</button></div>' +
      '<p class="cw-status" role="status" aria-live="polite" aria-atomic="true"></p>';
    container.append(desk);
    const figure = desk.querySelector('.cw-figure');
    const output = desk.querySelector('.cw-value');
    const formula = desk.querySelector('.cw-formula');
    const status = desk.querySelector('.cw-status');
    const align = desk.querySelector('.cw-align');
    const selectors = [...desk.querySelectorAll('button:not(.cw-align)')];
    let selected = 0;
    let aligned = false;

    function draw() {
      const rows = cases[selected].rows;
      const area = rows.reduce((sum, row) => sum + row, 0);
      const diameter = rows.length;
      const value = 4 * area / (diameter * diameter);
      figure.innerHTML = makeDrawing(rows, aligned);
      output.textContent = value.toFixed(3);
      formula.textContent = '4 × ' + area + ' ÷ ' + diameter + '²';
      const origin = selected === 0
        ? 'Westley’s listing has ' + area + ' underscores in ' + diameter + ' rows.'
        : 'This museum grid counts ' + area + ' cell centres inside a circle ' + diameter + ' cells across.';
      status.textContent = origin + ' The estimate is ' + Number(value.toFixed(8)) + '.' +
        (aligned ? ' Rows share a left edge so you can compare their lengths.' : '');
      selectors.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
      align.setAttribute('aria-pressed', String(aligned));
    }

    selectors.forEach((button, index) => button.addEventListener('click', () => {
      selected = index;
      draw();
    }));
    align.addEventListener('click', () => {
      aligned = !aligned;
      draw();
    });
    draw();
  };
})();
