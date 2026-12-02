(() => {
    const studies = [
        ['westley', window.mountContest],
        ['bytebeat', window.mountSound],
        ['fontemon', window.mountHumanObject],
        ['perlin-marble', window.mountMarble],
    ];
    for (const [id, mount] of studies) {
        const host = document.getElementById('study-' + id);
        if (host && mount) {
            mount(host.querySelector('.live-study'));
            host.querySelector('.static-plate').hidden = true;
        }
    }
    const textile = document.querySelector('.textile-study');
    if (!textile) return;
    const controls = textile.querySelector('.textile-controls');
    const buttons = controls.querySelectorAll('button');
    const images = textile.querySelectorAll('img');
    buttons.forEach((button, index) => {
        button.addEventListener('click', () => {
            buttons.forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
            images.forEach((image, i) => { image.hidden = i !== index; });
        });
    });
    controls.hidden = false;
})();
