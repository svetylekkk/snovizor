const siteHeader = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const mobileMenu = matchMedia('(max-width: 1050px)');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const sectionLinks = [...document.querySelectorAll('.site-nav a'), document.querySelector('.nav-cta')];
const sections = [...document.querySelectorAll('main > section[id]')];
const sectionDestinations = {
  intro: '#how',
  evening: '#recording',
  nightmare: '#guide',
  guest: '#privacy',
  weight: '#recording',
  library: '#recording'
};

function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
}

menuToggle.addEventListener('click', () => {
  const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!expanded));
});

siteHeader.addEventListener('click', ({ target }) => {
  if (target.closest('a')) closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
  closeMenu();
  menuToggle.focus();
});

mobileMenu.addEventListener('change', closeMenu);

let pending = false;
function updateNavigation() {
  pending = false;
  const line = window.innerHeight * .42;
  const active = sections.findLast((section) => section.getBoundingClientRect().top <= line);
  const destination = active ? (sectionDestinations[active.id] || `#${active.id}`) : '';
  sectionLinks.forEach((link) => {
    if (link.hash === destination) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function requestNavigation() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', requestNavigation, { passive: true });
window.addEventListener('resize', requestNavigation);
requestNavigation();

if (!motionPreference.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('entering');
      reveal.unobserve(entry.target);
    });
  }, { threshold: .12 });
  document.querySelectorAll('[data-reveal]').forEach((element) => reveal.observe(element));
}

const statementSequence = document.querySelector('.statement-sequence');
const statementStage = statementSequence.querySelector('.statement-stage');
const statementLines = [...statementStage.querySelectorAll('.statement-line')];
const orbitSequence = document.querySelector('.orbit-sequence');
const orbitStage = orbitSequence.querySelector('.orbit-stage');
const orbitField = orbitStage.querySelector('.orbit-field');
const pillow = orbitField.querySelector('.orbit-pillow');
const orbitCards = [...orbitField.querySelectorAll('.orbit-card')];
const librarySequence = document.querySelector('.library-sequence');
const libraryStage = librarySequence.querySelector('.library-stage');
const libraryTitle = libraryStage.querySelector('.library-copy h2');
const nightmareSection = document.getElementById('nightmare');
const nightmareStage = nightmareSection.querySelector('.skip-stage');
const nightmareCards = [...nightmareStage.querySelectorAll('.skip-card')];
const guestSection = document.getElementById('guest');
const guestStage = guestSection.querySelector('.guest-stage');
const guestCards = [...guestStage.querySelectorAll('.guest-card')];
const libraryStreams = [...libraryStage.querySelectorAll('.library-stream')].map((stream) => ({
  element: stream,
  frames: [...stream.querySelectorAll('.library-frame')]
}));
const pinnedMotion = matchMedia('(min-height: 500px) and (prefers-reduced-motion: no-preference)');
const TAU = Math.PI * 2;

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function ease(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

function sectionProgress(section, stage) {
  if (!stage) {
    const rect = section.getBoundingClientRect();
    return clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height));
  }
  const stickyTop = siteHeader.offsetHeight + 10;
  const distance = Math.max(1, section.offsetHeight - stage.offsetHeight);
  return clamp((stickyTop - section.getBoundingClientRect().top) / distance);
}

// Each line unfolds in perspective as the statement approaches the viewer.
function updateStatement(progress) {
  statementLines.forEach((line, index) => {
    const phase = ease((progress - index * .045) / .76);
    const movement = Math.sin(phase * Math.PI);
    const fromCenter = index - (statementLines.length - 1) / 2;
    line.style.setProperty('--line-scale', String(1 - .19 * movement));
    line.style.setProperty('--line-turn', `${fromCenter * 26 * movement}deg`);
    line.style.setProperty('--line-y', `${fromCenter * -15 * movement}px`);
    line.style.setProperty('--line-z', `${movement * 68}px`);
  });
}

// Keep the seven dreams in the same order, with equal distances along the orbit.
const orbitOrder = [0, 6, 1, 5, 2, 3, 4];
let orbitLayout;

function createOrbitTrack(radiusX, radiusY) {
  const points = [{ x: 0, y: radiusY, distance: 0 }];
  const segments = 240;
  const round = (value) => Math.sign(value) * Math.abs(value) ** .68;
  for (let index = 1; index <= segments; index++) {
    const angle = -index / segments * TAU;
    const x = round(Math.sin(angle)) * radiusX;
    const y = round(Math.cos(angle)) * radiusY;
    const previous = points[index - 1];
    const distance = previous.distance + Math.hypot(x - previous.x, y - previous.y);
    points.push({ x, y, distance });
  }
  const length = points[segments].distance;
  return (position) => {
    const distance = ((position % 1 + 1) % 1) * length;
    const index = points.findIndex((point) => point.distance > distance);
    const previous = points[index - 1];
    const next = points[index];
    const fraction = (distance - previous.distance) / (next.distance - previous.distance);
    return {
      x: previous.x + (next.x - previous.x) * fraction,
      y: previous.y + (next.y - previous.y) * fraction
    };
  };
}

function orbitPose(layout, index, progress) {
  const { scale, radiusX, radiusY, track } = layout;
  const travel = ease(Math.min(progress, 1 - progress) / .2);
  const position = (orbitOrder[index] + .5) / orbitCards.length + progress;
  const { x, y } = track(position);
  const front = (y / radiusY + 1) / 2;
  return {
    x, y,
    scale: scale * (.92 + front * .14),
    layer: Math.round(front * 150),
    turn: x / radiusX * -42 * travel,
    tilt: y / radiusY * 12 * travel,
    roll: x / radiusX * 8
  };
}

// Project the four corners using the same rotations and perspective as CSS.
// This lets larger photographs use the space between neighbouring cards safely.
function orbitBounds(pose, cardWidth, cardHeight, perspective) {
  const radians = Math.PI / 180;
  const roll = pose.roll * radians;
  const turn = pose.turn * radians;
  const tilt = pose.tilt * radians;
  const corners = [-.5, .5].flatMap((sideX) => [-.5, .5].map((sideY) => {
    const x = cardWidth * sideX;
    const y = cardHeight * sideY;
    const tiltedY = y * Math.cos(tilt);
    const tiltedZ = y * Math.sin(tilt);
    const turnedX = x * Math.cos(turn) + tiltedZ * Math.sin(turn);
    const turnedZ = -x * Math.sin(turn) + tiltedZ * Math.cos(turn);
    const projection = pose.scale / (1 - turnedZ / perspective);
    return {
      x: pose.x + (turnedX * Math.cos(roll) - tiltedY * Math.sin(roll)) * projection,
      y: pose.y + (turnedX * Math.sin(roll) + tiltedY * Math.cos(roll)) * projection
    };
  }));
  return {
    left: Math.min(...corners.map((point) => point.x)),
    right: Math.max(...corners.map((point) => point.x)),
    top: Math.min(...corners.map((point) => point.y)),
    bottom: Math.max(...corners.map((point) => point.y))
  };
}

// Fit the largest constant card size that leaves a gap for the entire rotation.
function fitOrbit(width, height, cardWidth, cardHeight, perspective) {
  const gap = Math.max(8, Math.min(14, width * .012));
  let lower = 0;
  let upper = 1.4;
  let layout;

  for (let attempt = 0; attempt < 11; attempt++) {
    const scale = (lower + upper) / 2;
    const radiusX = width / 2 - gap - cardWidth * scale * .58;
    const radiusY = height / 2 - gap - (cardHeight * .56 + cardWidth * .07) * scale;
    if (radiusX <= 0 || radiusY <= 0) {
      upper = scale;
      continue;
    }
    const track = createOrbitTrack(radiusX, radiusY);
    const candidate = { width, height, cardWidth, cardHeight, perspective, scale, radiusX, radiusY, track };
    let fits = true;
    const samples = 112;
    for (let sample = 0; sample <= samples && fits; sample++) {
      const boxes = orbitCards.map((_, index) => orbitBounds(orbitPose(candidate, index, sample / samples), cardWidth, cardHeight, perspective));
      fits = boxes.every((box, index) =>
        box.left >= -width / 2 + 3 && box.right <= width / 2 - 3 &&
        box.top >= -height / 2 + 3 && box.bottom <= height / 2 - 3 &&
        boxes.slice(0, index).every((other) =>
          Math.max(box.left - other.right, other.left - box.right, box.top - other.bottom, other.top - box.bottom) >= gap + 3
        )
      );
    }
    if (fits) {
      lower = scale;
      layout = candidate;
    } else {
      upper = scale;
    }
  }
  return layout;
}

function updateOrbit(progress) {
  const width = orbitField.clientWidth;
  const height = orbitField.clientHeight;
  const cardWidth = orbitCards[0].offsetWidth;
  const cardHeight = orbitCards[0].offsetHeight;
  const perspective = Math.min(1250, Math.max(430, window.innerWidth * .85));
  if (!width || !height || !cardWidth || !cardHeight) return;
  if (!orbitLayout || orbitLayout.width !== width || orbitLayout.height !== height ||
      orbitLayout.cardWidth !== cardWidth || orbitLayout.cardHeight !== cardHeight ||
      orbitLayout.perspective !== perspective) {
    orbitLayout = fitOrbit(width, height, cardWidth, cardHeight, perspective);
  }
  if (!orbitLayout) return;

  pillow.style.setProperty('--pillow-y', `${Math.sin(progress * TAU) * Math.min(24, height * .047)}px`);
  pillow.style.setProperty('--pillow-turn', `${-2 + Math.sin(progress * TAU) * 6}deg`);
  pillow.style.setProperty('--pillow-scale', String(1 + .045 * Math.sin(progress * TAU)));

  orbitCards.forEach((card, index) => {
    const pose = orbitPose(orbitLayout, index, progress);
    card.style.setProperty('--orbit-x', `${pose.x}px`);
    card.style.setProperty('--orbit-y', `${pose.y}px`);
    card.style.setProperty('--orbit-scale', String(pose.scale));
    card.style.setProperty('--orbit-layer', String(pose.layer));
    card.style.setProperty('--orbit-turn', `${pose.turn}deg`);
    card.style.setProperty('--orbit-tilt', `${pose.tilt}deg`);
    card.style.setProperty('--orbit-roll', `${pose.roll}deg`);
  });
}

// Each column travels one full loop; a card fades before crossing a wrap boundary.
const libraryRestAngles = [[-5, 5, -4], [4, -5, 6]];
function updateLibrary(progress) {
  const movement = Math.sin(progress * Math.PI);
  libraryTitle.style.setProperty('--library-turn', `${movement * 10}deg`);
  libraryTitle.style.setProperty('--library-title-scale', String(1 - .065 * movement));

  libraryStreams.forEach(({ element, frames }, streamIndex) => {
    const direction = streamIndex === 0 ? -1 : 1;
    const height = element.clientHeight;
    const cardHeight = Math.max(...frames.map((frame) => frame.offsetHeight));
    const cardWidth = frames[0].offsetWidth;
    const safety = Math.max(12, cardWidth * .09);
    const maxCenter = Math.max(0, (height - cardHeight - safety * 2) / 2);
    const spacing = Math.min(maxCenter * .78, cardHeight + 40);
    if (!spacing) return;
    const trackLength = spacing * frames.length;
    const halfTrack = trackLength / 2;
    const visibleExtent = Math.min(maxCenter, halfTrack);
    const fadeDistance = Math.max(1, visibleExtent - spacing);
    frames.forEach((frame, index) => {
      const restY = (index - (frames.length - 1) / 2) * spacing;
      const absolutePosition = restY + direction * progress * trackLength;
      const position = ((absolutePosition + halfTrack) % trackLength + trackLength) % trackLength - halfTrack;
      const opacity = ease((visibleExtent - Math.abs(position)) / fadeDistance);
      const wave = Math.sin(progress * TAU + index * .9);
      const y = Math.max(-maxCenter, Math.min(maxCenter, position));
      frame.style.setProperty('--library-y', `${y}px`);
      frame.style.setProperty('--library-x', `${wave * Math.min(10, cardWidth * .04) * movement}px`);
      frame.style.setProperty('--library-angle', `${libraryRestAngles[streamIndex][index] + direction * wave * 7 * movement}deg`);
      frame.style.setProperty('--library-scale', String(.92 + .08 * opacity));
      frame.style.setProperty('--library-opacity', String(opacity));
    });
  });
}

// The two smaller card stacks open in perspective as they approach the centre of the screen.
function updateCardStack(stage, cards, progress, guestStack = false) {
  if (stage.dataset.dissolving === 'true') return;
  const entering = 1 - ease((progress - .16) / .34);
  const leaving = ease((progress - .52) / .32);
  const width = stage.clientWidth;
  cards.forEach((card, index) => {
    const position = guestStack ? Number(card.style.getPropertyValue('--deck-position') || 0) : index === 0 ? 1 : -1;
    const offset = Math.min(98, width * .17);
    const exitSpread = width < 400 ? .22 : .55;
    card.style.setProperty('--stack-x', `${position * offset * (-entering + leaving * exitSpread)}px`);
    card.style.setProperty('--stack-y', `${(position * 20 + 36) * entering - 30 * leaving}px`);
    card.style.setProperty('--stack-roll', `${position * (-13 * entering + 7 * leaving)}deg`);
    card.style.setProperty('--stack-turn', `${position * (39 * entering - 21 * leaving)}deg`);
    card.style.setProperty('--stack-scale', String(1 - .1 * entering - .045 * leaving));
  });
}

const scrollScenes = [
  { section: statementSequence, stage: statementStage, render: updateStatement, progress: null },
  { section: orbitSequence, stage: orbitStage, render: updateOrbit, progress: null },
  { section: librarySequence, stage: libraryStage, render: updateLibrary, progress: null },
  { section: nightmareSection, stage: null, render: (progress) => updateCardStack(nightmareStage, nightmareCards, progress), progress: null },
  { section: guestSection, stage: null, render: (progress) => updateCardStack(guestStage, guestCards, progress, true), progress: null }
];
let animationFrame = 0;
let lastFrame = 0;

function renderScrollMotion(timestamp) {
  animationFrame = 0;
  if (!pinnedMotion.matches) return;
  const elapsed = lastFrame ? Math.min(timestamp - lastFrame, 50) : 16;
  const follow = 1 - Math.exp(-elapsed / 150);
  lastFrame = timestamp;
  let moving = false;

  const targets = scrollScenes.map(({ section, stage }) => sectionProgress(section, stage));
  scrollScenes.forEach((scene, index) => {
    const target = targets[index];
    const previous = scene.progress;
    const next = previous === null ? target : previous + (target - previous) * follow;
    scene.progress = Math.abs(next - target) < .001 ? target : next;
    if (scene.progress !== previous) scene.render(scene.progress);
    moving ||= scene.progress !== target;
  });
  if (moving) requestScrollMotion();
  else lastFrame = 0;
}

function requestScrollMotion() {
  if (!animationFrame && pinnedMotion.matches) animationFrame = requestAnimationFrame(renderScrollMotion);
}

function configureScrollMotion() {
  document.documentElement.classList.toggle('has-scroll-motion', pinnedMotion.matches);
  scrollScenes.forEach((scene) => { scene.progress = null; });
  lastFrame = 0;
  if (!pinnedMotion.matches) {
    [...statementLines, pillow, ...orbitCards, libraryTitle, ...libraryStreams.flatMap((stream) => stream.frames)]
      .forEach((element) => element.removeAttribute('style'));
    [...nightmareCards, ...guestCards].forEach((card) => {
      ['--stack-x', '--stack-y', '--stack-roll', '--stack-turn', '--stack-scale'].forEach((property) => card.style.removeProperty(property));
    });
  }
  requestScrollMotion();
}

pinnedMotion.addEventListener('change', configureScrollMotion);
window.addEventListener('scroll', requestScrollMotion, { passive: true });
function refreshScrollMotion() {
  scrollScenes.forEach((scene) => { scene.progress = null; });
  requestScrollMotion();
}
window.addEventListener('resize', refreshScrollMotion);
document.fonts?.ready.then(refreshScrollMotion);
configureScrollMotion();
