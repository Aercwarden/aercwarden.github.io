(() => {
  'use strict';

  let studyCount = 0;

  window.mountValueStudy = function mountValueStudy(container, options) {
    if (container.querySelector('.value-study')) return;
    const {
      title, description, source = 'Museum study · JavaScript', before, after,
      label, min, max, step = 1, allowed, defaultValue, hint, unit = '', onApply
    } = options;
    const study = document.createElement('section');
    study.className = 'value-study';
    study.setAttribute('aria-label', title);
    study.innerHTML = '<h3></h3><p class="study-description"></p><form novalidate><div class="maze-code"><span class="maze-source"></span><code><input type="text" inputmode="numeric" required autocomplete="off" spellcheck="false"></code></div><small></small><div class="maze-actions"><button type="submit">Apply</button><button type="button" class="study-reset"></button></div><p class="maze-error" role="alert"></p></form><div class="study-output"></div><p class="maze-result" role="status" aria-live="polite" aria-atomic="true"></p>';
    container.append(study);
    const form = study.querySelector('form');
    const input = form.querySelector('input');
    const note = form.querySelector('small');
    const error = form.querySelector('.maze-error');
    const result = study.querySelector('.maze-result');
    const output = study.querySelector('.study-output');
    const id = 'value-study-' + (++studyCount);
    const rangeHint = allowed ? 'Choose ' + allowed.join(', ') + '.' : 'Enter a whole number from ' + min + ' to ' + max + '.';
    study.querySelector('h3').textContent = title;
    study.querySelector('.study-description').textContent = description;
    study.querySelector('.maze-source').textContent = source;
    input.before(before);
    input.after(after);
    input.value = String(defaultValue);
    input.setAttribute('aria-label',label);
    note.id = id + '-hint';
    error.id = id + '-error';
    input.setAttribute('aria-describedby', note.id + ' ' + error.id);
    note.textContent = hint || rangeHint;
    const reset = form.querySelector('.study-reset');
    reset.textContent = 'Reset to ' + defaultValue + unit;

    function clearError() {
      input.removeAttribute('aria-invalid');
      error.textContent = '';
    }

    function show(value) {
      result.textContent = onApply(value, output) || '';
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      const text = input.value;
      const value = Number(text);
      const integerText = (min < 0 || allowed?.some(n => n < 0)) ? /^-?[0-9]+$/ : /^[0-9]+$/;
      const inDomain = allowed ? allowed.includes(value) : min <= value && value <= max && (value - min) % step === 0;
      if (!integerText.test(text) || !Number.isSafeInteger(value) || !inDomain) {
        input.setAttribute('aria-invalid', 'true');
        error.textContent = rangeHint;
        input.focus();
        return;
      }
      clearError();
      input.value = String(value);
      show(value);
    });
    input.addEventListener('input', clearError);
    reset.addEventListener('click', () => {
      input.value = String(defaultValue);
      clearError();
      show(defaultValue);
    });
    show(defaultValue);
  };

  // Reinterpret the binary32 representation, preserving the source expression's
  // left-to-right floating-point multiplications for this fixed positive input.
  function quakeEstimates(x) {
    const rounded = Math.fround;
    const bits = new DataView(new ArrayBuffer(4));
    bits.setFloat32(0, x, true);
    const guess = 0x5f3759df - (bits.getUint32(0, true) >>> 1);
    bits.setUint32(0, guess, true);
    const values = [bits.getFloat32(0, true)];
    for (let step = 1; step <= 2; step++) {
      const y = values[step-1];
      const product = rounded(rounded(rounded(0.5 * x) * y) * y);
      values.push(rounded(y * rounded(1.5 - product)));
    }
    return values;
  }

  window.mountQuakeStudy = function mountQuakeStudy(container) {
    container.classList.add('quake-study');
    const x = 4;
    const reference = 1 / Math.sqrt(x);
    const estimates = quakeEstimates(x);
    window.mountValueStudy(container, {
      title: 'Give the guess another correction',
      description: 'For an input of 4, the exact answer is one half. Start with the bit trick alone, then see how much error each correction removes.',
      source: 'Museum study · Pseudocode with binary32 arithmetic',
      before: 'x = 4\ny = bit_guess(x, 0x5f3759df)\nrepeat ',
      after: ' times:\n    y = y * (1.5 - 0.5 * x * y * y)',
      label: 'Number of corrections',
      allowed: [0, 1, 2],
      defaultValue: 1,
      hint: 'Enter 0, 1 or 2. Zero shows the initial guess.',
      onApply(steps, output) {
        output.classList.add('estimate-panel');
        if (!output.hasChildNodes()) {
          output.innerHTML = '<dl><div><dt>Your estimate</dt><dd class="q-value"></dd></div><div><dt>Exact answer</dt><dd class="q-exact"></dd></div><div><dt>Absolute error</dt><dd class="q-error"></dd></div></dl><div class="q-track" aria-hidden="true"><span></span></div><small>Remaining error as a share of the initial error</small>';
        }
        const y = estimates[steps];
        const error = Math.abs(y - reference);
        const remaining = error / Math.abs(estimates[0] - reference);
        output.querySelector('.q-value').textContent = y.toFixed(9);
        output.querySelector('.q-exact').textContent = reference.toFixed(9);
        output.querySelector('.q-error').textContent = error.toFixed(9);
        output.querySelector('.q-track span').style.width = (100 * remaining) + '%';
        if (steps === 0) return 'Before correction, the estimate is ' + error.toFixed(6) + ' below one half.';
        return 'After ' + steps + (steps === 1 ? ' correction, ' : ' corrections, ') +
          (100 * remaining).toFixed(2) + '% of the initial error remains.';
      }
    });
  };

  window.mountIntercalStudy = function mountIntercalStudy(container) {
    container.classList.add('intercal-study');
    const total = 15;
    window.mountValueStudy(container, {
      title: 'Ask the compiler politely',
      description: 'Each tile represents a statement. How many can begin with PLEASE before the verdict changes?',
      source: 'Museum study · Model of INTERCAL’s politeness check',
      before: 'statements = 15\npoliteLines = ',
      after: '\nshare = politeLines / statements\npolite_enough = 1/5 ≤ share ≤ 1/3',
      label: 'Number of statements marked PLEASE',
      min: 0, max: total, defaultValue: 4,
      hint: 'Enter a whole number from 0 to 15. Try 2, 3, 5 and 6.',
      onApply(count, output) {
        output.classList.add('courtesy-panel');
        if (!output.hasChildNodes()) {
          const strip = document.createElement('div');
          strip.className = 'courtesy-strip';
          strip.setAttribute('aria-hidden', 'true');
          for (let i = 0; i < total; i++) strip.append(document.createElement('span'));
          const verdict = document.createElement('strong');
          verdict.className = 'courtesy-verdict';
          output.append(strip, verdict);
        }
        const sufficient = 5 * count >= total;
        const excessive = 3 * count > total;
        const verdict = !sufficient ? 'Too few polite statements' :
          excessive ? 'Too many polite statements' : 'Passes the politeness check';
        [...output.querySelector('.courtesy-strip').children].forEach((tile,i) => {
          tile.textContent = i < count ? 'PLEASE' : 'DO';
          tile.classList.toggle('polite',i < count);
        });
        output.querySelector('.courtesy-verdict').textContent = verdict;
        return count + ' of 15 marked PLEASE. ' + verdict + '.';
      }
    });
  };
})();
