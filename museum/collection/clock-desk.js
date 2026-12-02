(() => {
  'use strict';

  const mono = 'ui-monospace, monospace';

  // The dial spans −1,000 to +1,000 ms. Zero is straight up.
  function makeDial(label) {
    const ticks = [];
    for (let n = -20; n <= 20; n++) {
      const major = n % 5 === 0;
      ticks.push('<line x1="98" y1="19" x2="98" y2="' + (major ? 28 : 23) +
        '" transform="rotate(' + (n * 6) + ' 98 91)" stroke="currentColor" stroke-width="' +
        (major ? 1.6 : 0.8) + '"/>');
    }
    return '<div class="mom-dial"><div class="mom-dial-name">'+label+'</div>' +
      '<svg viewBox="0 0 196 140" aria-hidden="true">' +
      '<path d="M34.8 127.5 A73 73 0 1 1 161.2 127.5" stroke="currentColor" fill="none" opacity=".3"/>' +
      ticks.join('') +
      '<g font-family="'+mono+'" fill="currentColor" font-size="8" text-anchor="middle">' +
      '<text x="98" y="37">0</text><text x="46" y="124">−1 s</text><text x="151" y="124">+1 s</text></g>' +
      '<g class="mom-hand"><path d="M97 100 L97.4 31 Q98 26 98.6 31 L100 100Z" fill="currentColor"/></g>' +
      '<circle cx="98" cy="91" r="5" fill="#26201d" stroke="currentColor" stroke-width="1.4"/>' +
      '</svg><strong class="mom-reading"></strong><small class="mom-timestamps"></small></div>';
  }

  function updateDial(dial, start, end) {
    const difference = end - start;
    const signed = (difference >= 0 ? '+' : '−') + Math.abs(difference) + ' ms';
    dial.querySelector('.mom-hand').style.transform = 'rotate(' + (difference * 0.12) + 'deg)';
    dial.querySelector('.mom-reading').textContent = signed;
    dial.querySelector('.mom-timestamps').textContent =
      (start / 1000).toFixed(3) + ' → ' + (end / 1000).toFixed(3) + ' s';
  }

  function selectMode(buttons, active) {
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button === active)));
  }

  window.mountClockDesk = function mountClockDesk(container) {
    if (!container || container.querySelector('.mom-clock-desk')) return;
    const desk = document.createElement('div');
    desk.className = 'mom-desk mom-clock-desk';
    desk.innerHTML = '<div class="mom-clock-case"><div class="mom-desk-top"><span>Paired chronometers</span><span>Δt / ms</span></div>' +
      '<div class="mom-dial-pair">' + makeDial('Wall-clock difference') + makeDial('Elapsed stopwatch') + '</div></div>' +
      '<div class="mom-actions" role="group" aria-label="Wall clock behavior">' +
      '<button type="button" data-step="0">Steady clock</button>' +
      '<button type="button" data-step="1000">Step back 1 second</button></div>' +
      '<p class="mom-result" role="status" aria-live="polite"></p>' +
      '<div class="mom-source-strip"><span>2017 report · Go</span><code>rtt := time.Now().Sub(start)</code></div>' +
      '<p class="mom-provenance">Museum reconstruction with a 250 ms trip. Cloudflare’s report traces the outage to negative timing samples entering resolver selection after averaging. ' +
      '<a href="https://blog.cloudflare.com/how-and-why-the-leap-second-affected-cloudflare-dns/">Graham-Cumming, 2017 ↗</a></p>';
    container.append(desk);
    const buttons = [...desk.querySelectorAll('button')];
    const [wallDial, elapsedDial] = desk.querySelectorAll('.mom-dial');
    const result = desk.querySelector('.mom-result');
    const departure = 2500;
    const duration = 250;
    function show(button) {
      const adjustment = Number(button.dataset.step);
      const arrival = departure + duration - adjustment;
      updateDial(wallDial, departure, arrival);
      updateDial(elapsedDial, 0, duration);
      selectMode(buttons, button);
      result.textContent = adjustment
        ? 'The reply arrives 250 ms later. Its wall timestamp reads 750 ms earlier than departure.'
        : 'A reply takes 250 ms. Both pairs of readings give the same duration.';
    }
    buttons.forEach(button => button.addEventListener('click', () => show(button)));
    show(buttons[0]);
  };

  window.mountBlessingDesk = function mountBlessingDesk(container) {
    if (!container || container.querySelector('.mom-blessing-desk')) return;
    const desk = document.createElement('div');
    desk.className = 'mom-desk mom-blessing-desk';
    desk.innerHTML = '<div class="mom-folio"><div class="mom-desk-top"><span>SQLite · src/main.c</span><span>3.45.0</span></div>' +
      '<div class="mom-leaf"><div class="mom-line-ref">Line 07 · comment excerpt</div>' +
      '<div class="mom-quote-space"><blockquote>May you do good and not evil.</blockquote>' +
      '<span class="mom-removed" hidden>Comment removed</span></div>' +
      '<div class="mom-line-ref">Line 17 · next directive</div><code>#include "sqliteInt.h"</code></div></div>' +
      '<div class="mom-actions" role="group" aria-label="Source reading view">' +
      '<button type="button">Read the source</button><button type="button">Hide comments</button></div>' +
      '<p class="mom-result" role="status" aria-live="polite"></p>' +
      '<p class="mom-provenance">Typeset excerpts from SQLite’s public-domain source. The header carries the date 15 September 2001. This edition is release 3.45.0, published in 2024. ' +
      '<a href="https://github.com/sqlite/sqlite/blob/version-3.45.0/src/main.c#L1-L17">Versioned listing ↗</a> · ' +
      '<a href="https://www.sqlite.org/copyright.html">Source dedication ↗</a></p>';
    container.append(desk);
    const buttons = [...desk.querySelectorAll('button')];
    const quote = desk.querySelector('blockquote');
    const removed = desk.querySelector('.mom-removed');
    const result = desk.querySelector('.mom-result');
    function show(hideComment) {
      quote.hidden = hideComment;
      removed.hidden = !hideComment;
      selectMode(buttons, buttons[Number(hideComment)]);
      result.textContent = hideComment
        ? 'With the comment hidden, the next directive brings in the library’s internal header.'
        : 'The first wish is followed by two more, asking the reader to forgive and to share.';
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => show(i === 1)));
    show(false);
  };
})();
