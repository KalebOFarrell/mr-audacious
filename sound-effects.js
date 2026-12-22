(() => {
  const preferenceKey = 'mr-audacious-sound-effects';
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const footer = document.querySelector('.social-follow, .follow');
  if (!footer) return;

  let enabled = true;
  try {
    enabled = localStorage.getItem(preferenceKey) !== 'off';
  } catch (error) {
    console.warn('Sound preference could not be loaded:', error);
  }

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'sound-toggle';
  toggle.setAttribute('aria-label', 'Sound effects');
  footer.append(toggle);
  let context;
  let masterGain;

  function updateToggle() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.textContent = `SOUND FX: ${enabled ? 'ON' : 'OFF'}`;
  }

  function playSound(kind) {
    if (!enabled || !AudioContext) return;
    try {
      if (!context) {
        context = new AudioContext();
        masterGain = context.createGain();
        masterGain.connect(context.destination);
      }
      if (context.state === 'suspended') {
        context.resume().catch((error) => console.warn('Sound effects could not resume:', error));
      }
      const sounds = {
        portrait: [320, 570, .24, 'sine'],
        cards: [440, 620, .12, 'triangle'],
        record: [235, 155, .14, 'sine'],
        crate: [185, 125, .13, 'triangle'],
        orbit: [180, 480, .3, 'sine'],
        reset: [440, 165, .22, 'sine'],
        navigation: [500, 650, .08, 'sine']
      };
      const [start, end, duration, waveform] = sounds[kind];
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(start, now);
      oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
      volume.gain.setValueAtTime(.0001, now);
      volume.gain.exponentialRampToValueAtTime(.025, now + .015);
      volume.gain.exponentialRampToValueAtTime(.0001, now + duration);
      oscillator.connect(volume);
      volume.connect(masterGain);
      oscillator.onended = () => { oscillator.disconnect(); volume.disconnect(); };
      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch (error) {
      console.warn('Sound effect could not play:', error);
    }
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    updateToggle();
    if (masterGain) masterGain.gain.setValueAtTime(enabled ? 1 : 0, context.currentTime);
    try {
      localStorage.setItem(preferenceKey, enabled ? 'on' : 'off');
    } catch (error) {
      console.warn('Sound preference could not be saved:', error);
    }
    if (enabled) playSound('cards');
  });
  if (!AudioContext) {
    toggle.disabled = true;
    toggle.textContent = 'SOUND FX UNAVAILABLE';
    toggle.setAttribute('aria-label', 'Sound effects unavailable in this browser');
  } else {
    updateToggle();
  }

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const target = event.target.closest('#portrait-button, #jack-card, .record, #back-to-crate, #deck-eject, .dj-mini, #planet-trigger, #orbit-reset');
    if (!target || target.disabled) return;
    if (target.id === 'planet-trigger' && target.getAttribute('aria-disabled') === 'true') return;
    const kind = target.id === 'portrait-button' ? 'portrait'
      : target.id === 'jack-card' || target.classList.contains('dj-mini') ? 'cards'
      : target.id === 'planet-trigger' ? 'orbit'
      : target.id === 'orbit-reset' ? 'reset' : 'record';
    playSound(kind);
  }, true);

  document.addEventListener('pointerup', (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('#crate-cover')) playSound('crate');
    else if (event.target.closest('.record.is-dragging') && document.elementFromPoint(event.clientX, event.clientY)?.closest('.crate-deck')) playSound('record');
  }, true);
  document.addEventListener('keydown', (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('#crate-cover') && ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) playSound('crate');
    else if (event.key === 'Enter' && !event.repeat && event.target.closest('a[href]')) playSound('navigation');
  });
  document.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0 && event.target instanceof Element && event.target.closest('a[href]')) playSound('navigation');
  });
})();
