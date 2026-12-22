(() => {
  const button = document.querySelector('#portrait-button');
  const canvas = document.querySelector('#portrait-particles');
  const context = canvas.getContext('2d');
  const hint = document.querySelector('#portrait-hint-text');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const photo = new Image();
  const portraitSource = new Image();
  const particles = [];
  let photoReady = false;
  let sourceReady = false;
  let leaving = false;
  let active = false;
  let animationFrame = 0;
  let width = 0;
  let height = 0;
  let portraitWidth = 0;
  let portraitHeight = 0;
  let originX = 0;
  let originY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointer = null;
  let tiltX = 0;
  let tiltY = 0;
  let transitionStart = 0;
  let lastFrame = 0;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const portraitBounds = button.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = bounds.width;
    height = bounds.height;
    portraitWidth = portraitBounds.width;
    portraitHeight = portraitBounds.height;
    originX = portraitBounds.left - bounds.left;
    originY = portraitBounds.top - bounds.top;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (active && reducedMotion.matches) draw(0);
  }

  function prepareParticles() {
    const sample = document.createElement('canvas');
    sample.width = 180;
    sample.height = 263;
    const sampleContext = sample.getContext('2d', { willReadFrequently: true });
    sampleContext.scale(sample.width / 1289, sample.height / 1882);
    sampleContext.translate(0, -300);
    sampleContext.drawImage(photo, 0, 0, 1289, 2182);
    const pixels = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
    for (let y = 0; y < sample.height; y += 2) {
      for (let x = 0; x < sample.width; x += 2) {
        const index = (y * sample.width + x) * 4;
        if (pixels[index + 3] < 128) continue;
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const noise = seed - Math.floor(seed);
        particles.push({
          x: x / sample.width - .5,
          y: y / sample.height - .5,
          z: (noise - .5) * .15 + (red + green + blue) / 765 * .06,
          color: `rgb(${Math.round(150 + red * .4)}, ${Math.round(12 + green * .22)}, ${Math.round(24 + blue * .18)})`,
          size: .7 + noise * .7,
          noise,
          offsetX: 0,
          offsetY: 0,
          velocityX: 0,
          velocityY: 0
        });
      }
    }
  }

  function draw(time) {
    context.clearRect(0, 0, width, height);
    const motionReduced = reducedMotion.matches;
    const elapsed = Math.max(0, time - transitionStart);
    const duration = active ? 1500 : 750;
    const progress = Math.min(elapsed / duration, 1);
    const burst = motionReduced ? 0 : Math.sin(progress * Math.PI * 3) * (1 - progress) ** 2;
    const frameScale = lastFrame ? Math.min((time - lastFrame) / 16.67, 2) : 1;
    lastFrame = time;
    const bounds = canvas.getBoundingClientRect();
    const cursorX = pointer ? pointer.x - bounds.left : Infinity;
    const cursorY = pointer ? pointer.y - bounds.top : Infinity;
    const radius = Math.max(70, Math.min(140, portraitWidth * .32));
    tiltX += (pointerX * .3 - tiltX) * .06;
    tiltY += (pointerY * .18 - tiltY) * .06;
    const idle = motionReduced ? 0 : Math.sin(time / 1800) * .025;
    const angleY = tiltX + idle;
    const angleX = -tiltY;
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const cosX = Math.cos(angleX);
    const sinX = Math.sin(angleX);
    for (const particle of particles) {
      const x = particle.x * cosY - particle.z * sinY;
      const depth = particle.x * sinY + particle.z * cosY;
      const y = particle.y * cosX - depth * sinX;
      const perspective = 1 / (1 - depth * .45);
      const baseX = originX + (x * perspective + .5) * portraitWidth;
      const baseY = originY + (y * perspective + .5) * portraitHeight;
      const dx = baseX - cursorX;
      const dy = baseY - cursorY;
      const distance = Math.hypot(dx, dy);
      const force = distance < radius && distance > 0 ? (1 - distance / radius) * radius * .3 : 0;
      const targetX = force ? dx / distance * force : 0;
      const targetY = force ? dy / distance * force : 0;
      if (motionReduced) {
        particle.offsetX = targetX;
        particle.offsetY = targetY;
      } else {
        particle.velocityX = (particle.velocityX + (targetX - particle.offsetX) * .12 * frameScale) * Math.pow(.8, frameScale);
        particle.velocityY = (particle.velocityY + (targetY - particle.offsetY) * .12 * frameScale) * Math.pow(.8, frameScale);
        particle.offsetX += particle.velocityX * frameScale;
        particle.offsetY += particle.velocityY * frameScale;
      }
      const angle = particle.noise * Math.PI * 2;
      const scatter = burst * (20 + particle.noise * portraitWidth * .16);
      const size = particle.size * Math.max(1.05, portraitWidth / 360) * perspective * (1 + Math.abs(burst) * .3);
      context.fillStyle = particle.color;
      context.fillRect(baseX + particle.offsetX + Math.cos(angle) * scatter, baseY + particle.offsetY + Math.sin(angle) * scatter, size, size);
    }
    if (!motionReduced && (active || elapsed < duration)) animationFrame = requestAnimationFrame(draw);
  }

  function showPortrait() {
    if (!photoReady || !sourceReady) return;
    button.disabled = false;
    hint.textContent = 'TAP THE PORTRAIT TO PLAY';
    document.body.classList.add('portrait-ready');
  }

  photo.addEventListener('load', () => {
    try {
      prepareParticles();
      resize();
      photoReady = true;
      showPortrait();
    } catch (error) {
      console.error('Unable to prepare the interactive portrait:', error);
      hint.textContent = 'INTERACTIVE PORTRAIT UNAVAILABLE';
    }
  });
  photo.addEventListener('error', () => {
    hint.textContent = 'PORTRAIT COULD NOT BE LOADED';
    console.error('Unable to load the portrait image.');
  });
  portraitSource.addEventListener('load', () => {
    sourceReady = true;
    showPortrait();
  });
  portraitSource.addEventListener('error', () => {
    hint.textContent = 'PORTRAIT COULD NOT BE LOADED';
    console.error('Unable to load the high-resolution portrait.');
  });
  photo.src = 'assets/home-portrait.webp';
  portraitSource.src = 'assets/home-portrait-clean.jpg';

  const talentDeck = document.querySelector('#talent-deck');
  const jackCard = document.querySelector('#jack-card');
  let talentDeckPinned = false;
  function setTalentDeckOpen(open) {
    talentDeck.classList.toggle('is-open', open);
    jackCard.setAttribute('aria-expanded', String(open));
  }
  talentDeck.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') setTalentDeckOpen(true);
  });
  talentDeck.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && !talentDeckPinned && !talentDeck.contains(document.activeElement)) setTalentDeckOpen(false);
  });
  jackCard.addEventListener('click', () => {
    talentDeckPinned = !talentDeckPinned;
    setTalentDeckOpen(talentDeckPinned);
  });
  talentDeck.addEventListener('focusout', (event) => {
    if (!talentDeck.contains(event.relatedTarget)) {
      talentDeckPinned = false;
      setTalentDeckOpen(false);
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (!talentDeck.contains(event.target)) {
      talentDeckPinned = false;
      setTalentDeckOpen(false);
    }
  });
  talentDeck.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && talentDeck.classList.contains('is-open')) {
      event.preventDefault();
      talentDeckPinned = false;
      setTalentDeckOpen(false);
      jackCard.focus();
    }
  });

  function atomizeAndNavigate(destination) {
    const step = 5;
    const sample = document.createElement('canvas');
    sample.width = Math.ceil(window.innerWidth / step);
    sample.height = Math.ceil(window.innerHeight / step);
    const sampleContext = sample.getContext('2d', { willReadFrequently: true });
    sampleContext.scale(1 / step, 1 / step);

    const portraitBounds = button.getBoundingClientRect();
    if (active) {
      const bounds = canvas.getBoundingClientRect();
      sampleContext.drawImage(canvas, bounds.left, bounds.top, bounds.width, bounds.height);
    } else if (photoReady) {
      sampleContext.drawImage(photo, 0, photo.height * 300 / 2182, photo.width, photo.height * 1882 / 2182,
        portraitBounds.left, portraitBounds.top, portraitBounds.width, portraitBounds.height);
    }

    const textSelector = '.wordmark, nav a, .eyebrow, h1 > span, h1 strong, .hero-tagline, .music-link, .portrait-hint';
    const textElements = [...document.querySelectorAll(textSelector)];
    textElements.push(...document.querySelectorAll(active ? '.max-label, .max-star' : '.gold-spark'));
    textElements.forEach((element) => {
      const bounds = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (!bounds.width || !bounds.height) return;
      sampleContext.fillStyle = style.color;
      sampleContext.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      sampleContext.textBaseline = 'middle';
      sampleContext.fillText(element.textContent.trim().replace(/\s+/g, ' '), bounds.left, bounds.top + bounds.height / 2, bounds.width);
    });

    const pixels = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
    const pieces = [];
    for (let y = 0; y < sample.height; y += 1) {
      for (let x = 0; x < sample.width; x += 1) {
        const index = (y * sample.width + x) * 4;
        if (pixels[index + 3] < 80) continue;
        const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const noise = seed - Math.floor(seed);
        const startX = x * step;
        const startY = y * step;
        pieces.push({
          x: startX,
          y: startY,
          angle: Math.atan2(startY - window.innerHeight / 2, startX - window.innerWidth / 2) + (noise - .5),
          distance: 140 + noise * 450,
          size: 2 + noise * 2,
          color: `rgb(${pixels[index]}, ${pixels[index + 1]}, ${pixels[index + 2]})`
        });
      }
    }

    const overlay = document.createElement('canvas');
    overlay.className = 'navigation-particles';
    overlay.width = window.innerWidth;
    overlay.height = window.innerHeight;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.append(overlay);
    const overlayContext = overlay.getContext('2d');
    document.body.classList.add('is-leaving');
    let start;
    let navigated = false;
    const finish = () => {
      if (navigated) return;
      navigated = true;
      window.location.assign(destination);
    };
    window.setTimeout(finish, 2000);
    function animate(time) {
      if (navigated) return;
      if (start === undefined) start = time;
      const progress = Math.min((time - start) / 1250, 1);
      const spread = 1 - (1 - progress) ** 3;
      overlayContext.clearRect(0, 0, overlay.width, overlay.height);
      overlayContext.globalAlpha = Math.min(1, (1 - progress) * 2);
      for (const piece of pieces) {
        overlayContext.fillStyle = piece.color;
        overlayContext.fillRect(piece.x + Math.cos(piece.angle) * piece.distance * spread,
          piece.y + Math.sin(piece.angle) * piece.distance * spread - progress * 35, piece.size, piece.size);
      }
      if (progress < 1) requestAnimationFrame(animate);
      else finish();
    }
    requestAnimationFrame(animate);
  }

  document.querySelectorAll('a[href="music.html"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
      event.preventDefault();
      if (leaving) return;
      leaving = true;
      atomizeAndNavigate(link.href);
    });
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    leaving = false;
    document.body.classList.remove('is-leaving');
    document.querySelector('.navigation-particles')?.remove();
  });

  button.addEventListener('click', () => {
    active = !active;
    document.body.classList.toggle('is-particle-mode', active);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', active ? 'Return to the photo portrait' : 'Turn the portrait into particles');
    hint.textContent = active ? 'TAP TO RETURN' : 'TAP THE PORTRAIT TO PLAY';
    cancelAnimationFrame(animationFrame);
    transitionStart = performance.now();
    lastFrame = 0;
    if (active) {
      resize();
    }
    if (!reducedMotion.matches) animationFrame = requestAnimationFrame(draw);
  });
  window.addEventListener('pointermove', (event) => {
    pointerX = (event.clientX / window.innerWidth - .5) * 2;
    pointerY = (event.clientY / window.innerHeight - .5) * 2;
    pointer = { x: event.clientX, y: event.clientY };
    if (active && reducedMotion.matches) draw(performance.now());
  }, { passive: true });
  window.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') {
      pointer = null;
      if (active && reducedMotion.matches) draw(performance.now());
    }
  });
  document.documentElement.addEventListener('pointerleave', () => {
    pointer = null;
    if (active && reducedMotion.matches) draw(performance.now());
  });
  window.addEventListener('resize', resize, { passive: true });
  reducedMotion.addEventListener('change', () => {
    cancelAnimationFrame(animationFrame);
    if (active) {
      if (reducedMotion.matches) draw(0);
      else animationFrame = requestAnimationFrame(draw);
    }
  });
})();
