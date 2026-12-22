const socialOrbit = document.querySelector(".socials-orbit");
const planetTrigger = document.querySelector("#planet-trigger");
const orbitReset = document.querySelector("#orbit-reset");
const orbitStatus = document.querySelector("#orbit-status");
const orbitInstruction = document.querySelector("#orbit-instruction");
const orbitLinks = [...document.querySelectorAll(".social-orbit-icon")];
const cinematicPlanet = document.querySelector("#cinematic-planet");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let activeOrbitPointer = null;
let orbitResumeTimer;
let cinematicTimer;
let resetTimer;

function revealSocials() {
  if (!socialOrbit.classList.contains("is-transforming")) return;
  clearTimeout(cinematicTimer);
  const returnFocus = document.activeElement === planetTrigger;
  document.body.classList.remove("is-transforming");
  document.body.classList.add("is-socials-revealed");
  socialOrbit.classList.remove("is-transforming");
  socialOrbit.classList.add("is-revealed");
  orbitLinks.forEach((link) => {
    const bounds = link.parentElement.getBoundingClientRect();
    link.style.setProperty("--burst-x", `${innerWidth / 2 - bounds.left - bounds.width / 2}px`);
    link.style.setProperty("--burst-y", `${innerHeight / 2 - bounds.top - bounds.height / 2}px`);
  });
  orbitLinks.forEach((link) => { link.inert = false; });
  planetTrigger.removeAttribute("aria-disabled");
  orbitReset.hidden = false;
  orbitInstruction.textContent = "CHOOSE A PLATFORM TO FOLLOW THE JOURNEY";
  orbitStatus.textContent = "The social links are ready. Choose a platform or reset the orbit.";
  if (returnFocus) orbitReset.focus({ preventScroll: true });
}

function finishWhenAnimationStops() {
  if (!socialOrbit.classList.contains("is-transforming")) return;
  if (cinematicPlanet.getAnimations().some((animation) => animation.playState === "running")) {
    cinematicTimer = setTimeout(finishWhenAnimationStops, 250);
  } else {
    revealSocials();
  }
}

function setCollapseOrigins() {
  document.querySelectorAll("body > .legal-header, body > .socials-main, body > .legal-footer, body > .social-follow").forEach((element) => {
    const bounds = element.getBoundingClientRect();
    element.style.setProperty("--hole-x", `${(innerWidth / 2 - bounds.left) / bounds.width * 100}%`);
    element.style.setProperty("--hole-y", `${(innerHeight / 2 - bounds.top) / bounds.height * 100}%`);
  });
}

planetTrigger.addEventListener("click", () => {
  if (socialOrbit.classList.contains("is-transforming")) return;
  clearTimeout(orbitResumeTimer);
  activeOrbitPointer = null;
  socialOrbit.classList.remove("is-interacting");
  const planetBounds = planetTrigger.getBoundingClientRect();
  cinematicPlanet.style.setProperty("--planet-start-x", `${planetBounds.left + planetBounds.width / 2 - innerWidth / 2}px`);
  cinematicPlanet.style.setProperty("--planet-start-y", `${planetBounds.top + planetBounds.height / 2 - innerHeight / 2}px`);
  setCollapseOrigins();
  orbitLinks.forEach((link) => { link.inert = true; });
  planetTrigger.setAttribute("aria-disabled", "true");
  document.body.classList.add("is-transforming");
  socialOrbit.classList.add("is-transforming");
  orbitInstruction.textContent = "THE UNIVERSE IS TRANSFORMING";
  orbitStatus.textContent = "The social universe is transforming.";
  if (reducedMotion.matches) revealSocials();
  else cinematicTimer = setTimeout(finishWhenAnimationStops, 7000);
});

cinematicPlanet.addEventListener("animationend", (event) => {
  if (event.target === cinematicPlanet && event.animationName === "cinematic-voyage") revealSocials();
});

orbitReset.addEventListener("click", () => {
  clearTimeout(cinematicTimer);
  clearTimeout(resetTimer);
  orbitLinks.forEach((link) => { link.inert = true; });
  orbitReset.hidden = true;
  orbitInstruction.textContent = "RETURNING TO ORBIT";
  orbitStatus.textContent = "The universe is reversing back to orbit.";
  if (reducedMotion.matches) {
    socialOrbit.classList.remove("is-revealed");
    document.body.classList.remove("is-socials-revealed");
    orbitLinks.forEach((link) => { link.inert = false; });
    orbitInstruction.textContent = "TAP THE PLANET TO ENTER THE UNIVERSE";
    orbitStatus.textContent = "Orbit reset.";
    planetTrigger.focus({ preventScroll: true });
    return;
  }
  document.body.classList.add("is-resetting");
  resetTimer = setTimeout(finishReset, 1000);
});

function finishReset() {
  clearTimeout(resetTimer);
  document.body.classList.remove("is-resetting");
  document.body.classList.remove("is-socials-revealed");
  socialOrbit.classList.remove("is-revealed");
  orbitLinks.forEach((link) => { link.inert = false; });
  orbitInstruction.textContent = "TAP THE PLANET TO ENTER THE UNIVERSE";
  orbitStatus.textContent = "Orbit reset.";
  planetTrigger.focus({ preventScroll: true });
}

document.body.addEventListener("animationend", (event) => {
  if (event.target === cinematicPlanet && event.animationName === "planet-reverse") finishReset();
});

reducedMotion.addEventListener("change", () => {
  if (!reducedMotion.matches) return;
  if (socialOrbit.classList.contains("is-transforming")) revealSocials();
  if (document.body.classList.contains("is-resetting")) finishReset();
});

socialOrbit.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || !(event.target instanceof Element) || !event.target.closest(".social-orbit-icon")) return;
  clearTimeout(orbitResumeTimer);
  activeOrbitPointer = event.pointerId;
  socialOrbit.classList.add("is-interacting");
});

function finishOrbitInteraction(event) {
  if (event.pointerId !== activeOrbitPointer) return;
  activeOrbitPointer = null;
  orbitResumeTimer = setTimeout(() => socialOrbit.classList.remove("is-interacting"), 350);
}

document.addEventListener("pointerup", finishOrbitInteraction);
document.addEventListener("pointercancel", finishOrbitInteraction);
window.addEventListener("blur", () => {
  activeOrbitPointer = null;
  clearTimeout(orbitResumeTimer);
  socialOrbit.classList.remove("is-interacting");
});
