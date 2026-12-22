// Add releases with releaseDate in YYYY-MM-DD format; for matching or unknown dates, list newest first.
// The year is used when releaseDate is omitted. Artwork and preview can use local asset paths.
const releases = [
  {
    title: "Dance With Me?",
    artist: "Mr. Audacious feat. Izzy Valentine",
    type: "Single",
    year: "2026",
    artwork: "assets/dance-with-me.webp",
    preview: "assets/dance-with-me-preview.mp3",
    spotify: "https://open.spotify.com/track/1hs8Bcq89trgJEZMEmxixc",
    appleMusic: "https://music.apple.com/us/album/dance-with-me-feat-izzy-valentine/6850113146?i=6850113147",
    youtubeMusic: "https://youtu.be/xgKFzG-zRwM",
    labelColor: "#713044",
    bpm: 146.3
  }
].sort(compareReleasesByDate);

function compareReleasesByDate(a, b) {
  return String(b.releaseDate || b.year || "").localeCompare(String(a.releaseDate || a.year || ""));
}

const rail = document.getElementById("record-rail");
const crateWindow = document.getElementById("crate-window");
const crateCover = document.getElementById("crate-cover");
const collectionView = document.querySelector(".collection");
const recordStage = document.getElementById("record-stage");
const count = document.getElementById("release-count");
const countLabel = document.getElementById("release-count-label");
const audio = document.getElementById("audio-preview");
const playButton = document.getElementById("play-toggle");
const stopButton = document.getElementById("stop-audio");
const progress = document.getElementById("progress");
const elapsed = document.getElementById("elapsed-time");
const duration = document.getElementById("duration-time");
const status = document.getElementById("player-status");
const playerDisc = document.getElementById("player-disc");
const playerArt = document.getElementById("player-art");
const stageCover = document.getElementById("stage-cover");
const discLabel = document.getElementById("disc-label");
const deck = document.querySelector(".crate-deck");
const deckPlatter = document.querySelector(".deck-platter");
const deckPlatterTrigger = document.querySelector(".deck-fx-trigger");
const deckVinyl = document.querySelector(".deck-vinyl");
const deckVinylLabel = document.querySelector(".deck-vinyl span");
const deckFxPopover = document.getElementById("deck-fx-popover");
const stageFxPopover = document.getElementById("stage-fx-popover");
const deckStatus = document.getElementById("deck-status");
const deckEject = document.getElementById("deck-eject");
const miniDJ = document.querySelector(".dj-mini");
const highEqControl = document.getElementById("eq-high");
const midEqControl = document.getElementById("eq-mid");
const lowEqControl = document.getElementById("eq-low");
const volumeControl = document.getElementById("master-volume");
const tempoControl = document.getElementById("tempo-control");
const tempoValue = document.getElementById("tempo-value");
const deckAPlay = document.getElementById("deck-a-play");
const trackTitle = document.getElementById("now-playing-title");
const trackArtist = document.getElementById("track-artist");
const trackType = document.getElementById("track-type");
const trackNumber = document.getElementById("track-number");
let selectedIndex = 0;
let spinning = false;
let activeDrag = null;
let suppressRecordClick = null;
let audioGraph = null;
let selectedAudioEffect = "dry";
let coverOpen = 85;
let coverDrag = null;

const fxSurfaces = [
  { trigger: deckPlatterTrigger, container: document.querySelector(".dj-console"), panel: deckFxPopover },
  { trigger: playerDisc, container: playerArt, panel: stageFxPopover }
];

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function setStatus(message) {
  status.textContent = message;
}

function closeFxPopovers() {
  fxSurfaces.forEach(({ trigger, container, panel }) => {
    panel.hidden = true;
    container.classList.remove("has-fx-open");
    trigger.setAttribute("aria-expanded", "false");
  });
}

function eqGain(control) {
  return (Number(control.value) - 50) * 0.24;
}

function updateTempo() {
  const percent = Number(tempoControl.value);
  const rate = percent / 100;
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  tempoValue.textContent = `${percent}%`;
  tempoControl.setAttribute("aria-valuetext", `${percent} percent speed`);
  document.documentElement.style.setProperty("--deck-spin-period", `${1.33 / rate}s`);
  document.documentElement.style.setProperty("--record-spin-period", `${2.2 / rate}s`);
  document.documentElement.style.setProperty("--stage-spin-period", `${3.1 / rate}s`);
  const bpm = (Number(releases[selectedIndex]?.bpm) || 120) * rate;
  updateDJMotion();
  if (!audio.paused) deckStatus.textContent = `PLAYING · ${Number(bpm.toFixed(1))} BPM`;
}

function updateDJMotion() {
  const bpm = (Number(releases[selectedIndex]?.bpm) || 120) * audio.playbackRate;
  miniDJ.style.setProperty("--head-bob-period", `${Math.round(60000 / bpm)}ms`);
  miniDJ.classList.toggle("is-playing", !audio.paused);
}

function setPlaying(isPlaying) {
  playButton.classList.toggle("is-playing", isPlaying);
  playButton.setAttribute("aria-label", isPlaying ? "Pause preview" : "Play preview");
  deckAPlay.textContent = isPlaying ? "❚❚ PAUSE" : "▶ PLAY";
  deckAPlay.setAttribute("aria-label", isPlaying ? "Pause record" : "Play record");
  const release = releases[selectedIndex];
  const bpm = (Number(release?.bpm) || 120) * audio.playbackRate;
  updateDJMotion();
  deckPlatter.classList.toggle("is-playing", isPlaying);
  if (deck.classList.contains("has-record")) {
    miniDJ.setAttribute("aria-label", `${isPlaying ? "Pause" : "Resume"} ${release.title}`);
    miniDJ.setAttribute("aria-pressed", String(isPlaying));
  }
  deckStatus.textContent = isPlaying
    ? `PLAYING · ${Number(bpm.toFixed(1))} BPM`
    : deck.classList.contains("has-record") ? "ON DECK · PAUSED" : "DRAG VINYL TO PLAY";
  setSpinning(isPlaying);
  if (!isPlaying) closeFxPopovers();
}

function createAudioGraph() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) throw new Error("Web Audio is not supported in this browser.");

  const context = new AudioContextConstructor();
  const source = context.createMediaElementSource(audio);
  audio.volume = 1;

  const lowEq = context.createBiquadFilter();
  lowEq.type = "lowshelf";
  lowEq.frequency.value = 250;
  lowEq.gain.value = eqGain(lowEqControl);
  const midEq = context.createBiquadFilter();
  midEq.type = "peaking";
  midEq.frequency.value = 1000;
  midEq.Q.value = 1;
  midEq.gain.value = eqGain(midEqControl);
  const highEq = context.createBiquadFilter();
  highEq.type = "highshelf";
  highEq.frequency.value = 4000;
  highEq.gain.value = eqGain(highEqControl);
  source.connect(lowEq);
  lowEq.connect(midEq);
  midEq.connect(highEq);

  const masterGain = context.createGain();
  masterGain.gain.value = Number(volumeControl.value) / 100;
  masterGain.connect(context.destination);
  const dryGain = context.createGain();
  highEq.connect(dryGain);
  dryGain.connect(masterGain);

  const delay = context.createDelay(1);
  delay.delayTime.value = 0.28;
  const feedback = context.createGain();
  feedback.gain.value = 0.24;
  const echoGain = context.createGain();
  echoGain.gain.value = 0;
  highEq.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(echoGain);
  echoGain.connect(masterGain);

  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1200;
  const filterGain = context.createGain();
  filterGain.gain.value = 0;
  highEq.connect(filter);
  filter.connect(filterGain);
  filterGain.connect(masterGain);

  const convolver = context.createConvolver();
  const impulseLength = Math.floor(context.sampleRate * 1.8);
  const impulse = context.createBuffer(2, impulseLength, context.sampleRate);
  for (let channel = 0; channel < impulse.numberOfChannels; channel += 1) {
    const samples = impulse.getChannelData(channel);
    for (let sample = 0; sample < impulseLength; sample += 1) {
      samples[sample] = (Math.random() * 2 - 1) * (1 - sample / impulseLength) ** 3;
    }
  }
  convolver.buffer = impulse;
  const reverbGain = context.createGain();
  reverbGain.gain.value = 0;
  highEq.connect(convolver);
  convolver.connect(reverbGain);
  reverbGain.connect(masterGain);

  audioGraph = {
    context, dryGain, echoGain, filterGain, reverbGain,
    lowEq, midEq, highEq, masterGain
  };
  return audioGraph;
}

async function updateMixerEq() {
  try {
    const graph = audioGraph || createAudioGraph();
    if (graph.context.state === "suspended") await graph.context.resume();
    const now = graph.context.currentTime;
    graph.lowEq.gain.setTargetAtTime(eqGain(lowEqControl), now, 0.025);
    graph.midEq.gain.setTargetAtTime(eqGain(midEqControl), now, 0.025);
    graph.highEq.gain.setTargetAtTime(eqGain(highEqControl), now, 0.025);
    graph.masterGain.gain.setTargetAtTime(Number(volumeControl.value) / 100, now, 0.025);
  } catch (error) {
    console.error("Could not apply mixer settings.", error);
    setStatus("Mixer controls are unavailable in this browser.");
    deckStatus.textContent = "MIXER UNAVAILABLE";
  }
}

async function applyAudioEffect(effect) {
  const allowedEffects = ["dry", "echo", "filter", "reverb"];
  if (!allowedEffects.includes(effect)) throw new Error("Unknown audio effect.");

  if (effect === "dry" && !audioGraph) {
    selectedAudioEffect = effect;
  } else {
    const graph = audioGraph || createAudioGraph();
    if (graph.context.state === "suspended") await graph.context.resume();
    const now = graph.context.currentTime;
    graph.dryGain.gain.setTargetAtTime(effect === "filter" ? 0 : 1, now, 0.025);
    graph.echoGain.gain.setTargetAtTime(effect === "echo" ? 0.34 : 0, now, 0.025);
    graph.filterGain.gain.setTargetAtTime(effect === "filter" ? 1 : 0, now, 0.025);
    graph.reverbGain.gain.setTargetAtTime(effect === "reverb" ? 0.38 : 0, now, 0.025);
    selectedAudioEffect = effect;
  }

  document.querySelectorAll("[data-audio-effect]").forEach((button) => {
    const active = button.dataset.audioEffect === selectedAudioEffect;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const effectNames = { dry: "Original sound", echo: "Echo", filter: "Filter", reverb: "Reverb" };
  setStatus(`${effectNames[effect]} effect selected.`);
}

function bindFxSurface({ trigger, container, panel }) {
  const setOpen = (open) => {
    const shouldOpen = open && !audio.paused && Boolean(releases[selectedIndex]?.preview);
    panel.hidden = !shouldOpen;
    container.classList.toggle("has-fx-open", shouldOpen);
    trigger.setAttribute("aria-expanded", String(shouldOpen));
  };

  trigger.addEventListener("pointerenter", (event) => {
    if (trigger === deckPlatterTrigger) deck.classList.add("is-disk-hovered");
    if (event.pointerType !== "touch") setOpen(true);
  });
  container.addEventListener("pointerleave", (event) => {
    if (trigger === deckPlatterTrigger) deck.classList.remove("is-disk-hovered");
    if (event.pointerType !== "touch") setOpen(false);
  });
  trigger.addEventListener("click", () => {
    if (trigger === deckPlatterTrigger) deck.classList.add("is-disk-hovered");
    setOpen(panel.hidden);
  });
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (trigger === deckPlatterTrigger) deck.classList.add("is-disk-hovered");
      setOpen(panel.hidden);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  });
  container.addEventListener("focusout", (event) => {
    if (!container.contains(event.relatedTarget)) {
      setOpen(false);
      if (trigger === deckPlatterTrigger) deck.classList.remove("is-disk-hovered");
    }
  });
}

function setSpinning(isSpinning) {
  spinning = isSpinning;
  playerDisc.classList.toggle("is-spinning", isSpinning);
  if (!releases[selectedIndex]?.preview) {
    playButton.classList.toggle("is-playing", isSpinning);
    playButton.setAttribute("aria-label", isSpinning ? "Pause record" : "Spin record");
  }
  rail.querySelectorAll(".record").forEach((record, index) => {
    record.classList.toggle("is-spinning", isSpinning && index === selectedIndex);
  });
}

function setLink(link, href, label) {
  link.textContent = label;
  if (href) {
    link.href = href;
    link.removeAttribute("aria-disabled");
    link.removeAttribute("tabindex");
  } else {
    link.removeAttribute("href");
    link.setAttribute("aria-disabled", "true");
    link.setAttribute("tabindex", "-1");
  }
}

function updateReleaseLinks(release) {
  const footer = document.querySelector(".collection-footer");
  footer.setAttribute("aria-label", `Listen to ${release.title}`);
  footer.querySelector(".footer-listen-label strong").textContent = release.title;
  const names = { spotify: "Spotify", appleMusic: "Apple Music", youtubeMusic: "YouTube" };
  document.querySelectorAll("[data-platform]").forEach((link) => {
    const platform = link.dataset.platform;
    setLink(link, release[platform], names[platform]);
  });
  document.querySelectorAll("[data-footer-platform]").forEach((link) => {
    const platform = link.dataset.footerPlatform;
    setLink(link, release[platform], names[platform]);
  });
}

function drawReleases() {
  count.textContent = String(releases.length).padStart(2, "0");
  countLabel.textContent = releases.length === 1 ? "record" : "records";
  rail.replaceChildren(...releases.map((release, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "record";
    button.style.setProperty("--tilt", `${(index % 3 - 1) * 1.2}deg`);
    button.style.setProperty("--record-layer", String(-index));
    button.style.setProperty("--label-color", release.labelColor || "#713044");
    button.style.setProperty("--label-art", `url("${release.artwork}")`);
    button.setAttribute("aria-label", `Select ${release.title} by ${release.artist}`);
    button.setAttribute("aria-pressed", "false");

    const disc = document.createElement("span");
    disc.className = "record-disc";
    disc.setAttribute("aria-hidden", "true");
    button.addEventListener("pointerdown", (event) => beginDiskDrag(event, button, index, disc));

    const sleeve = document.createElement("span");
    sleeve.className = "record-sleeve";
    const artwork = document.createElement("img");
    artwork.src = release.artwork;
    artwork.alt = "";
    artwork.width = 1400;
    artwork.height = 1400;
    artwork.loading = "lazy";
    sleeve.append(artwork);

    button.append(disc, sleeve);
    button.addEventListener("click", (event) => {
      if (suppressRecordClick === button) {
        suppressRecordClick = null;
        event.preventDefault();
        return;
      }
      selectRelease(index, true);
    });
    return button;
  }));
}

function selectRelease(index, autoplay, openPlayer = true) {
  if (index < 0 || index >= releases.length) return;
  selectedIndex = index;
  const release = releases[index];
  const recordButtons = rail.querySelectorAll(".record");

  recordButtons.forEach((button, buttonIndex) => {
    const active = buttonIndex === index;
    button.classList.toggle("is-selected", active);
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("is-spinning", active && !audio.paused);
  });

  trackTitle.textContent = release.title;
  trackArtist.textContent = release.artist;
  trackType.textContent = `${release.type} · ${release.year}`;
  trackNumber.textContent = String(index + 1).padStart(2, "0");
  stageCover.src = release.artwork;
  stageCover.alt = `${release.title} cover artwork`;
  deckVinylLabel.style.setProperty("--deck-label-art", `url("${release.artwork}")`);
  discLabel.style.setProperty("--label-color", release.labelColor || "#713044");
  discLabel.style.setProperty("--label-art", `url("${release.artwork}")`);
  playerArt.style.setProperty("--label-color", release.labelColor || "#713044");
  if (openPlayer) {
    playerDisc.classList.add("is-extracted");
    collectionView.hidden = true;
    recordStage.hidden = false;
    playButton.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  progress.value = "0";
  progress.style.setProperty("--progress", "0%");
  elapsed.textContent = "0:00";
  duration.textContent = "0:00";
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  setPlaying(false);

  updateReleaseLinks(release);

  if (release.preview) {
    audio.src = release.preview;
    setStatus(autoplay ? "Loading preview…" : "Preview ready — press play.");
    if (autoplay) {
      audio.play().then(() => {
        setPlaying(true);
        setStatus("Now playing preview.");
      }).catch(() => {
        setPlaying(false);
        setStatus("Preview could not start. Press play to try again.");
      });
    }
  } else {
    if (autoplay) {
      setSpinning(true);
      setStatus("Record spinning — add a preview file to hear the music.");
    } else {
      setStatus("Tap the record to spin it. Preview audio is not configured yet.");
    }
  }

}

function beginDiskDrag(event, record, index, disc) {
  if (!event.isPrimary || event.button !== 0) return;
  const bounds = disc.getBoundingClientRect();
  activeDrag = {
    pointerId: event.pointerId,
    record,
    index,
    disc,
    startX: event.clientX,
    startY: event.clientY,
    startScrollLeft: crateWindow.scrollLeft,
    canDragDisk: !record.classList.contains("is-loaded"),
    intent: null,
    offsetX: event.clientX - bounds.left,
    offsetY: event.clientY - bounds.top,
    width: bounds.width,
    height: bounds.height,
    moved: false,
    ghost: null
  };
  record.setPointerCapture(event.pointerId);
}

function pointIsInside(bounds, x, y) {
  return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
}

function moveDraggedDisk(event) {
  const drag = activeDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
  if (!drag.moved && distance < 8) return;

  if (!drag.intent) {
    const horizontal = Math.abs(event.clientX - drag.startX) > Math.abs(event.clientY - drag.startY);
    if (horizontal && rail.children.length > 1 && rail.offsetWidth > crateWindow.clientWidth) drag.intent = "browse";
    else if (drag.canDragDisk) drag.intent = "disk";
    else return;
  }
  if (drag.intent === "browse") {
    drag.moved = true;
    crateWindow.scrollLeft = drag.startScrollLeft - (event.clientX - drag.startX);
    return;
  }

  if (!drag.moved) {
    drag.moved = true;
    drag.record.classList.add("is-dragging");
    const release = releases[drag.index];
    const ghost = document.createElement("div");
    ghost.className = "drag-vinyl";
    ghost.style.setProperty("--drag-label-art", `url("${release.artwork}")`);
    ghost.style.width = `${drag.width}px`;
    ghost.style.height = `${drag.height}px`;
    document.body.append(ghost);
    drag.ghost = ghost;
  }

  drag.ghost.style.left = `${event.clientX - drag.offsetX}px`;
  drag.ghost.style.top = `${event.clientY - drag.offsetY}px`;
  const overDeck = pointIsInside(deck.getBoundingClientRect(), event.clientX, event.clientY);
  deck.classList.toggle("is-drop-target", overDeck);
  deckPlatter.classList.toggle("is-drop-target", overDeck);
  if (overDeck) deckStatus.textContent = "DROP TO PLAY";
  else if (!deck.classList.contains("has-record")) deckStatus.textContent = "DRAG VINYL TO PLAY";
}

function finishDiskDrag(event) {
  const drag = activeDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  activeDrag = null;
  if (!drag.moved) return;

  suppressRecordClick = drag.record;
  window.setTimeout(() => {
    if (suppressRecordClick === drag.record) suppressRecordClick = null;
  }, 0);
  if (drag.intent === "browse") return;
  const droppedOnDeck = pointIsInside(deck.getBoundingClientRect(), event.clientX, event.clientY);
  deck.classList.remove("is-drop-target");
  deckPlatter.classList.remove("is-drop-target");
  drag.record.classList.remove("is-dragging");

  if (droppedOnDeck) {
    drag.record.classList.add("is-loaded");
    deck.classList.add("has-record");
    const target = deckVinyl.getBoundingClientRect();
    drag.ghost.classList.add("is-landing");
    drag.ghost.offsetWidth;
    drag.ghost.style.left = `${target.left}px`;
    drag.ghost.style.top = `${target.top}px`;
    drag.ghost.style.width = `${target.width}px`;
    drag.ghost.style.height = `${target.height}px`;
    selectRelease(drag.index, true, false);
    window.setTimeout(() => drag.ghost?.remove(), 360);
  } else {
    drag.ghost.classList.add("is-cancelled");
    window.setTimeout(() => drag.ghost?.remove(), 200);
    if (!deck.classList.contains("has-record")) deckStatus.textContent = "DRAG VINYL TO PLAY";
  }
}

function cancelDiskDrag(event) {
  const drag = activeDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  activeDrag = null;
  drag.record.classList.remove("is-dragging");
  deck.classList.remove("is-drop-target");
  deckPlatter.classList.remove("is-drop-target");
  if (drag.ghost) {
    drag.ghost.classList.add("is-cancelled");
    window.setTimeout(() => drag.ghost?.remove(), 200);
  }
}

function returnToCrate() {
  audio.pause();
  if (Number.isFinite(audio.duration)) audio.currentTime = 0;
  setPlaying(false);
  playerDisc.classList.remove("is-extracted");
  rail.querySelectorAll(".record").forEach((record) => {
    record.classList.remove("is-selected", "is-spinning");
    record.setAttribute("aria-pressed", "false");
  });
  recordStage.hidden = true;
  collectionView.hidden = false;
  rail.querySelectorAll(".record")[selectedIndex]?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function ejectRecord() {
  const loadedRecord = rail.querySelector(".record.is-loaded");
  if (!loadedRecord || deck.classList.contains("is-ejecting")) return;

  const loadedIndex = Array.from(rail.querySelectorAll(".record")).indexOf(loadedRecord);
  const release = releases[loadedIndex];
  const targetDisc = loadedRecord.querySelector(".record-disc");
  loadedRecord.classList.remove("is-selected", "is-spinning");
  loadedRecord.style.transition = "none";
  loadedRecord.offsetWidth;
  const targetBounds = targetDisc.getBoundingClientRect();
  loadedRecord.style.removeProperty("transition");
  const sourceBounds = deckVinyl.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = "drag-vinyl is-eject-pop";
  ghost.style.setProperty("--drag-label-art", `url("${release.artwork}")`);
  ghost.style.left = `${sourceBounds.left}px`;
  ghost.style.top = `${sourceBounds.top}px`;
  ghost.style.width = `${sourceBounds.width}px`;
  ghost.style.height = `${sourceBounds.height}px`;
  document.body.append(ghost);

  audio.pause();
  if (Number.isFinite(audio.duration)) audio.currentTime = 0;
  setPlaying(false);
  deck.classList.add("is-ejecting");
  miniDJ.disabled = true;
  deckEject.disabled = true;
  deckStatus.textContent = "RETURNING TO SLEEVE";
  progress.value = "0";
  progress.style.setProperty("--progress", "0%");
  elapsed.textContent = "0:00";
  setStatus("Returning record to its sleeve…");

  window.setTimeout(() => {
    ghost.classList.remove("is-eject-pop");
    ghost.classList.add("is-landing");
    ghost.offsetWidth;
    ghost.style.left = `${targetBounds.left}px`;
    ghost.style.top = `${targetBounds.top}px`;
    ghost.style.width = `${targetBounds.width}px`;
    ghost.style.height = `${targetBounds.height}px`;
  }, 150);

  window.setTimeout(() => {
    ghost.remove();
    loadedRecord.classList.remove("is-loaded", "is-selected", "is-spinning");
    loadedRecord.setAttribute("aria-pressed", "false");
    deck.classList.remove("has-record", "is-ejecting", "is-disk-hovered");
    miniDJ.disabled = false;
    deckEject.disabled = false;
    miniDJ.setAttribute("aria-label", "Make the mini DJ dance");
    miniDJ.setAttribute("aria-pressed", "false");
    deckStatus.textContent = "DRAG VINYL TO PLAY";
    setStatus("Record returned to the crate.");
  }, 620);
}

playButton.addEventListener("click", () => {
  const release = releases[selectedIndex];
  if (!release?.preview) {
    setSpinning(!spinning);
    setStatus(spinning
      ? "Record spinning — add a preview file to hear the music."
      : "Record motion paused. Preview audio is not configured yet.");
    return;
  }
  if (audio.paused) {
    audio.play().then(() => {
      setPlaying(true);
      setStatus("Now playing preview.");
    }).catch(() => {
      setPlaying(false);
      setStatus("Preview could not start. Check the audio file and try again.");
    });
  } else {
    audio.pause();
    setPlaying(false);
    setStatus("Preview paused.");
  }
});

stopButton.addEventListener("click", () => {
  audio.pause();
  if (Number.isFinite(audio.duration)) audio.currentTime = 0;
  setPlaying(false);
  progress.value = "0";
  progress.style.setProperty("--progress", "0%");
  elapsed.textContent = "0:00";
  setStatus("Preview stopped.");
});

audio.addEventListener("timeupdate", () => {
  const percent = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
  progress.value = String(percent);
  progress.style.setProperty("--progress", `${percent}%`);
  elapsed.textContent = formatTime(audio.currentTime);
});
audio.addEventListener("loadedmetadata", () => { duration.textContent = formatTime(audio.duration); });
audio.addEventListener("ended", () => { setPlaying(false); setStatus("Preview finished."); });
audio.addEventListener("error", () => {
  if (releases[selectedIndex]?.preview) {
    setPlaying(false);
    setStatus("Unable to load this preview. Check the configured audio file.");
  }
});
progress.addEventListener("input", () => {
  if (!Number.isFinite(audio.duration) || !audio.duration) return;
  audio.currentTime = (Number(progress.value) / 100) * audio.duration;
  progress.style.setProperty("--progress", `${progress.value}%`);
});

document.getElementById("scroll-back").addEventListener("click", () => {
  rail.parentElement.scrollBy({ left: -260, behavior: "smooth" });
});
document.getElementById("scroll-forward").addEventListener("click", () => {
  rail.parentElement.scrollBy({ left: 260, behavior: "smooth" });
});
function setCoverOpen(value) {
  coverOpen = Math.max(0, Math.min(100, Math.round(value)));
  crateCover.style.setProperty("--cover-open", String(coverOpen / 100));
  crateCover.setAttribute("aria-valuenow", String(coverOpen));
  crateCover.setAttribute("aria-valuetext", `${coverOpen}% open`);
  crateWindow.inert = coverOpen === 0;
}
crateCover.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  crateCover.focus({ preventScroll: true });
  coverDrag = { pointerId: event.pointerId, startY: event.clientY, startOpen: coverOpen, moved: false };
  crateCover.classList.add("is-dragging");
  crateCover.setPointerCapture(event.pointerId);
});
crateCover.addEventListener("pointermove", (event) => {
  if (!coverDrag || event.pointerId !== coverDrag.pointerId) return;
  const distance = event.clientY - coverDrag.startY;
  if (Math.abs(distance) > 3) coverDrag.moved = true;
  const travel = crateCover.parentElement.clientHeight;
  if (travel > 0) setCoverOpen(coverDrag.startOpen + distance / travel * 100);
});
crateCover.addEventListener("pointerup", (event) => {
  if (!coverDrag || event.pointerId !== coverDrag.pointerId) return;
  if (!coverDrag.moved) setCoverOpen(coverOpen >= 50 ? 0 : 100);
});
crateCover.addEventListener("lostpointercapture", () => {
  coverDrag = null;
  crateCover.classList.remove("is-dragging");
});
crateCover.addEventListener("keydown", (event) => {
  let value;
  switch (event.key) {
    case "ArrowLeft": case "ArrowDown": value = coverOpen - 5; break;
    case "ArrowRight": case "ArrowUp": value = coverOpen + 5; break;
    case "PageDown": value = coverOpen - 10; break;
    case "PageUp": value = coverOpen + 10; break;
    case "Home": value = 0; break;
    case "End": value = 100; break;
    case "Enter": case " ": value = coverOpen >= 50 ? 0 : 100; break;
    default: return;
  }
  event.preventDefault();
  setCoverOpen(value);
});
document.addEventListener("pointermove", moveDraggedDisk);
document.addEventListener("pointerup", finishDiskDrag);
document.addEventListener("pointercancel", cancelDiskDrag);
fxSurfaces.forEach(bindFxSurface);
document.querySelectorAll(".fx-popover").forEach((panel) => {
  panel.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-audio-effect]");
    if (!button) return;
    try {
      await applyAudioEffect(button.dataset.audioEffect);
    } catch (error) {
      console.error("Could not apply the selected audio effect.", error);
      setStatus("Audio effect unavailable. Try another effect or return to Dry.");
    }
  });
});
[highEqControl, midEqControl, lowEqControl, volumeControl].forEach((control) => {
  control.addEventListener("input", () => { void updateMixerEq(); });
});
tempoControl.addEventListener("input", updateTempo);
document.querySelectorAll(".eq-dial").forEach((dial) => {
  const control = dial.querySelector("input");
  let drag = null;
  const updateDial = () => {
    dial.style.setProperty("--eq-angle", `${(Number(control.value) - 50) * 2.7}deg`);
    control.setAttribute("aria-valuetext", `${eqGain(control).toFixed(1)} decibels`);
  };
  control.addEventListener("input", updateDial);
  updateDial();
  dial.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    control.focus({ preventScroll: true });
    drag = { pointerId: event.pointerId, startY: event.clientY, startValue: Number(control.value) };
    dial.setPointerCapture(event.pointerId);
  });
  dial.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    control.value = String(Math.max(0, Math.min(100, Math.round(drag.startValue + drag.startY - event.clientY))));
    control.dispatchEvent(new Event("input", { bubbles: true }));
  });
  dial.addEventListener("lostpointercapture", () => { drag = null; });
});
deckAPlay.addEventListener("click", () => {
  if (deck.classList.contains("is-ejecting")) return;
  if (!deck.classList.contains("has-record")) {
    const record = rail.querySelectorAll(".record")[selectedIndex];
    record.classList.add("is-loaded");
    deck.classList.add("has-record");
    selectRelease(selectedIndex, true, false);
  } else {
    miniDJ.click();
  }
});
miniDJ.addEventListener("click", () => {
  if (deck.classList.contains("has-record") && releases[selectedIndex]?.preview) {
    if (audio.paused) {
      audio.play().then(() => {
        setPlaying(true);
        setStatus("Now playing preview.");
      }).catch(() => {
        setPlaying(false);
        setStatus("Preview could not start. Check the audio file and try again.");
      });
    } else {
      audio.pause();
      setPlaying(false);
      setStatus("Preview paused.");
    }
    return;
  }
  const dancing = miniDJ.classList.toggle("is-dancing");
  miniDJ.setAttribute("aria-pressed", String(dancing));
});
document.getElementById("back-to-crate").addEventListener("click", returnToCrate);
deckEject.addEventListener("click", ejectRecord);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !recordStage.hidden) returnToCrate();
});

drawReleases();
updateReleaseLinks(releases[0]);

function animateMusicEntrance() {
  if (!document.documentElement.classList.contains("music-entering")) return;
  const step = 7;
  const sample = document.createElement("canvas");
  sample.width = Math.ceil(window.innerWidth / step);
  sample.height = Math.ceil(window.innerHeight / step);
  const sampleContext = sample.getContext("2d", { willReadFrequently: true });
  sampleContext.scale(1 / step, 1 / step);

  const intro = document.querySelector(".intro");
  const introBounds = intro.getBoundingClientRect();
  const crate = document.querySelector(".crate");
  const crateX = introBounds.left;
  const crateY = introBounds.bottom + parseFloat(getComputedStyle(intro).marginBottom);
  const crateWidth = crate.offsetWidth;
  const crateHeight = crate.offsetHeight;
  sampleContext.fillStyle = "#795639";
  sampleContext.fillRect(crateX, crateY, crateWidth, crateHeight);
  sampleContext.fillStyle = "#292724";
  sampleContext.fillRect(crateX + 16, crateY + 58, crateWidth - 32, Math.min(160, crateHeight * .3));
  sampleContext.fillStyle = "#3e2a20";
  sampleContext.fillRect(crateX + 16, crateY + 235, crateWidth - 32, Math.max(0, crateHeight - 260));
  const artwork = rail.querySelector("img");
  if (artwork.complete && artwork.naturalWidth) {
    const size = Math.min(185, crateWidth * .45);
    sampleContext.drawImage(artwork, crateX + 25, crateY + 265, size, size);
  }
  document.querySelectorAll(".topbar .wordmark, .header-links a, .intro .eyebrow, .intro h1, .intro-copy, .crate-count").forEach((element) => {
    const bounds = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (!bounds.width || !bounds.height) return;
    sampleContext.fillStyle = style.color;
    sampleContext.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    sampleContext.textBaseline = "middle";
    sampleContext.fillText(element.textContent.trim().replace(/\s+/g, " "), bounds.left, bounds.top + bounds.height / 2, bounds.width);
  });

  const pixels = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
  const pieces = [];
  for (let y = 0; y < sample.height; y += 1) {
    for (let x = 0; x < sample.width; x += 1) {
      const index = (y * sample.width + x) * 4;
      if (pixels[index + 3] < 80) continue;
      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const noise = seed - Math.floor(seed);
      const targetX = x * step;
      const targetY = y * step;
      pieces.push({
        x: targetX,
        y: targetY,
        angle: Math.atan2(targetY - innerHeight / 2, targetX - innerWidth / 2) + (noise - .5),
        distance: 150 + noise * 450,
        size: 2 + noise * 2,
        color: `rgb(${pixels[index]}, ${pixels[index + 1]}, ${pixels[index + 2]})`
      });
    }
  }

  const overlay = document.createElement("canvas");
  overlay.className = "music-entry-particles";
  overlay.width = innerWidth;
  overlay.height = innerHeight;
  overlay.setAttribute("aria-hidden", "true");
  document.body.append(overlay);
  const context = overlay.getContext("2d");
  let start;
  let revealed = false;
  function animate(time) {
    if (start === undefined) start = time;
    const progress = Math.min((time - start) / 1450, 1);
    const distance = (1 - progress) ** 2;
    if (progress >= .48 && !revealed) {
      revealed = true;
      document.documentElement.classList.remove("music-entering");
    }
    context.clearRect(0, 0, overlay.width, overlay.height);
    context.globalAlpha = Math.min(1, (1 - progress) * 2.2);
    for (const piece of pieces) {
      context.fillStyle = piece.color;
      context.fillRect(piece.x + Math.cos(piece.angle) * piece.distance * distance,
        piece.y + Math.sin(piece.angle) * piece.distance * distance, piece.size, piece.size);
    }
    if (progress < 1) requestAnimationFrame(animate);
    else overlay.remove();
  }
  requestAnimationFrame(animate);
  window.setTimeout(() => {
    document.documentElement.classList.remove("music-entering");
    overlay.remove();
  }, 2500);
}

animateMusicEntrance();
