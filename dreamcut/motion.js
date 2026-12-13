const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const motionScene = document.querySelector('.dream-motion');
const dreamStage = motionScene.querySelector('.dream-stage');
const motionCards = [...motionScene.querySelectorAll('.dream-card')];
const shortScreen = matchMedia('(max-height: 580px)');
const smallScreen = matchMedia('(max-width: 740px)');
const heroImage = document.querySelector('.hero-image');
const siteHeader = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const mobileMenu = matchMedia('(max-width: 1050px)');
const sectionLinks = [...document.querySelectorAll('.site-nav a')];
const sections = sectionLinks.map((link) => document.querySelector(link.hash));

function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
}

menuToggle.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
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

const limit = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => value * value * (3 - 2 * value);

const revealGroups = [...document.querySelectorAll('[data-reveal]')].map((element) => {
  const targets = [...element.querySelectorAll(
    '.scroll-line, :scope > p, :scope > img, :scope > .recording-shot > img, :scope > .instruction-card'
  )];

  if (!targets.length) targets.push(element);
  targets.forEach((target) => target.classList.add('scroll-target'));
  const kind = element.dataset.reveal;
  const cardSide = kind === 'card' && element.matches(':nth-child(even)') ? 1 : -1;
  return { element, targets, kind, cardSide, shift: 0 };
});

const pixelWords = [...document.querySelectorAll('.pixel-word')].map((word) => {
  const ink = document.createElement('span');
  ink.className = 'pixel-ink';
  ink.textContent = word.textContent;
  const canvas = document.createElement('canvas');
  canvas.className = 'pixel-glyphs';
  canvas.setAttribute('aria-hidden', 'true');
  word.replaceChildren(ink, canvas);
  return { word, ink, canvas };
});

function addPixelLayers(frame) {
  const img = frame.querySelector('img');
  function draw() {
    if (!img.naturalWidth || frame.querySelector('canvas')) return;

    [58, 24].forEach((width, index) => {
      const canvas = document.createElement('canvas');
      canvas.className = index ? 'pixel-layer is-coarse' : 'pixel-layer';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = width;
      canvas.height = Math.round(width * img.naturalHeight / img.naturalWidth);
      const context = canvas.getContext('2d');
      if (!context) return;

      context.imageSmoothingQuality = 'high';
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      frame.append(canvas);
    });
  }

  if (img.complete) draw();
  else img.addEventListener('load', draw, { once: true });
}

function drawPixelWords() {
  if (motionPreference.matches) return;
  pixelWords.forEach(({ word, ink, canvas }) => {
    const context = canvas.getContext('2d');
    if (!context) return;

    const style = getComputedStyle(ink);
    const fontSize = parseFloat(style.fontSize);
    const paddingX = fontSize * .055;
    const paddingY = fontSize * .12;
    const width = word.offsetWidth + 2 * paddingX;
    const height = word.offsetHeight + 2 * paddingY;
    if (width <= 0 || height <= 0) return;

    const pixel = Math.max(2, fontSize / 17);
    canvas.width = Math.ceil(width / pixel);
    canvas.height = Math.ceil(height / pixel);
    context.scale(canvas.width / width, canvas.height / height);
    context.font = `${style.fontWeight} ${fontSize}px Onest`;
    const text = style.textTransform === 'uppercase' ? ink.textContent.toUpperCase() : ink.textContent;
    context.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    context.fillStyle = style.color;
    context.textAlign = 'center';
    const metrics = context.measureText(text);
    const ascent = metrics.fontBoundingBoxAscent ?? fontSize * .8;
    const descent = metrics.fontBoundingBoxDescent ?? fontSize * .2;
    context.fillText(text, width / 2, (height + ascent - descent) / 2);
    word.classList.add('has-pixels');
  });
}

function setPixels(element, amount) {
  element.style.setProperty('--pixel-detail', ease(limit(amount / .55)).toFixed(3));
  element.style.setProperty('--pixel-blocks', ease(limit((amount - .38) / .62)).toFixed(3));
}

// Each pose is [scroll progress, x %, y %, depth px, roll degrees, opacity].
const dreamPaths = [
  // Childhood street
  [
    [0, -62, 6, 32, -9, 1],
    [.10, 9, -17, 114, 9, 1],
    [.23, 45, 16, -100, 17, .87],
    [.35, -44, 21, -150, -15, .66],
    [.48, -63, 9, -165, -12, 0],
  ],
  // Endless stairway
  [
    [0, 0, -17, -103, 4, 1],
    [.09, -42, 17, -43, -15, 1],
    [.22, -9, 11, 110, -12, 1],
    [.33, 54, -20, -106, 19, .88],
    [.47, 21, 22, -170, -10, 0],
  ],
  // Goose at dawn
  [
    [0, 64, 13, -112, 8, 1],
    [.13, 45, 25, -127, -10, .93],
    [.26, 13, -11, 43, 16, 1],
    [.33, -13, -20, 107, -13, 1],
    [.44, -58, 14, -110, -20, .87],
    [.58, 43, 6, -164, 16, 0],
  ],
  // Train in the clouds
  [
    [.23, 60, -26, -146, 12, 0],
    [.34, 30, -21, -65, -12, .98],
    [.43, -16, 11, 114, 11, 1],
    [.56, 49, 18, -55, 17, .95],
    [.64, -48, -13, -138, -14, .7],
    [.72, -63, 13, -165, -12, 0],
  ],
  // Empty school corridor
  [
    [.36, -52, 27, -155, -15, 0],
    [.46, -51, 10, -101, 9, 1],
    [.54, 18, -15, 123, -11, 1],
    [.64, 39, 20, -21, 15, 1],
    [.73, -45, -19, -112, -18, .8],
    [.87, -64, 9, -160, -11, 0],
  ],
  // Forgotten bouquet
  [
    [.53, 61, 23, -159, 12, 0],
    [.62, 47, 7, -57, 14, 1],
    [.70, -12, -14, 115, -12, 1],
    [.82, -45, 17, -100, -16, .91],
    [.91, 43, -5, -126, 16, .66],
    [1, 62, 12, -160, 10, 0],
  ],
  // Goose under the moon
  [
    [.65, -63, -23, -156, -11, 0],
    [.76, -45, -12, -71, -18, .9],
    [.83, 33, 21, 39, 16, 1],
    [.92, -6, -13, 117, -8, 1],
    [1, 8, 2, 103, 4, 1],
  ],
];

function renderDreams(progress, viewport) {
  const depthScale = smallScreen.matches ? .47 : 1;
  const verticalScale = .55 + .45 * limit((viewport - 580) / 220);

  motionCards.forEach((card, cardIndex) => {
    const path = dreamPaths[cardIndex];
    const next = path.findIndex(([time]) => time > progress);
    const endIndex = next < 0 ? path.length : next;
    const start = path[Math.max(0, endIndex - 1)];
    const end = path[Math.min(endIndex, path.length - 1)];
    const blend = start === end ? 0 : ease((progress - start[0]) / (end[0] - start[0]));
    const [x, y, depth, roll, opacity] = start.slice(1).map((value, index) => (
      value + (end[index + 1] - value) * blend
    ));

    card.style.setProperty('--x', (x / 64).toFixed(4));
    card.style.setProperty('--y', `${(y * verticalScale).toFixed(2)}%`);
    card.style.setProperty('--z', `${(depth * depthScale).toFixed(2)}px`);
    card.style.setProperty('--rx', `${(y * .42 - 4).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${(x * .27 - roll * .38).toFixed(2)}deg`);
    card.style.setProperty('--rz', `${(roll * (smallScreen.matches ? .76 : 1)).toFixed(2)}deg`);
    card.style.setProperty('--shade', opacity.toFixed(3));
    // Stack whole cards by depth instead of letting tilted planes intersect.
    card.style.zIndex = String(Math.round(depth * 10) * motionCards.length + cardIndex);
    setPixels(card, .83 * (1 - ease(limit((depth + 17) / 120))));
  });
}

function renderReveal(group, rect, viewport, headerHeight, stageProgress, scrollOffset) {
  const { element, targets, kind, cardSide } = group;
  const top = rect.top - group.shift + scrollOffset;
  const range = Math.max(115, viewport * .31);
  const approach = (viewport * .92 - top) / range;
  const tilt = smallScreen.matches ? 10 : 24;

  targets.forEach((target, index) => {
    let progress = ease(limit(approach - index * .12));
    let offset = (1 - progress) * (kind === 'card' ? 43 : 28);
    let opacity = .25 + progress * .75;
    let angle = (1 - progress) * -10;

    if (kind === 'intro') {
      const exit = ease(limit((98 - top - index * 36) / (viewport * .48)));
      offset = exit * (-12 - index * 9);
      opacity = 1 - exit * .36;
      angle = exit * 10;
    } else if (kind === 'stage') {
      const arrival = ease(limit((stageProgress + .22 - index * .1) / .46));
      const entering = ease(limit((viewport * .97 - top) / (viewport * .28)));
      progress = Math.min(entering, arrival);
      opacity = .28 + progress * .72;
      offset = (1 - progress) * 25;
      angle = (1 - progress) * -12;
    } else if (kind === 'perspective') {
      const middle = rect.height / 2 + top - viewport / 2;
      const bend = Math.max(-1, Math.min(1, middle / (viewport * .7)));
      const lineTop = top + index * rect.height / targets.length;
      const exit = ease(limit((headerHeight + 64 - lineTop) / 110));
      angle = bend * tilt + (index - 1.5) * 7;
      offset = (1 - progress) * 38 + bend * (index - 1.5) * 5;
      opacity *= 1 - exit * .95;
      target.style.setProperty('--reveal-width', (1 - Math.abs(bend + (index - 1.5) * .17) * .08).toFixed(3));
    }

    if (kind === 'card') {
      const roll = smallScreen.matches ? 1.5 + (1 - progress) * 2.5 : 4 + (1 - progress) * 5;
      target.style.setProperty('--guide-roll', `${cardSide * roll}deg`);
      target.style.setProperty('--guide-yaw', `${cardSide * (1 - progress) * 17}deg`);
    }

    target.style.setProperty('--reveal-y', `${offset.toFixed(2)}px`);
    target.style.setProperty('--reveal-opacity', opacity.toFixed(3));
    target.style.setProperty('--reveal-tilt', `${angle.toFixed(2)}deg`);
    if (target === element) group.shift = offset;

    if (kind === 'stage' || kind === 'perspective') {
      const intensity = kind === 'stage' ? 1 - ease(limit((stageProgress - .68) / .32)) * .7 : .89;
      target.style.setProperty('--glyph-opacity', (intensity * ease(limit(progress * 1.25))).toFixed(3));
    }
  });
}

let animationFrame = 0;
let lastTime = 0;
let easedScroll;
let activeLink;

function renderFrame(time) {
  animationFrame = 0;
  const viewport = window.innerHeight;
  const scroll = window.scrollY;
  const headerHeight = siteHeader.offsetHeight;
  const sectionBounds = sections.map((section) => section.getBoundingClientRect());
  let activeIndex = sectionBounds.findLastIndex((rect) => rect.top <= viewport * .44);
  if (scroll + viewport >= document.documentElement.scrollHeight - 2) {
    activeIndex = sections.length - 1;
  }
  const link = sectionLinks[activeIndex];
  if (link !== activeLink) {
    activeLink?.removeAttribute('aria-current');
    link?.setAttribute('aria-current', 'location');
    activeLink = link;
  }

  if (motionPreference.matches) return;
  const elapsed = lastTime ? Math.min(40, time - lastTime) : 16;
  easedScroll ??= scroll;
  const difference = scroll - easedScroll;
  easedScroll = Math.abs(difference) < .15 ? scroll : easedScroll + difference * (1 - Math.exp(-elapsed / 85));
  const scrollOffset = scroll - easedScroll;
  const motionBounds = motionScene.getBoundingClientRect();
  const animatedDreams = !shortScreen.matches;
  const deckTravel = Math.max(1, motionBounds.height - dreamStage.offsetHeight);
  const stageTop = motionBounds.top + scrollOffset;
  const stageProgress = animatedDreams ? limit((headerHeight - stageTop) / deckTravel) : 1;
  const revealBounds = revealGroups.map(({ element }) => element.getBoundingClientRect());
  const heroBounds = heroImage.getBoundingClientRect();

  if (animatedDreams && motionBounds.top < viewport && motionBounds.bottom > 0) renderDreams(stageProgress, viewport);
  revealGroups.forEach((group, index) => renderReveal(group, revealBounds[index], viewport, headerHeight, stageProgress, scrollOffset));
  setPixels(heroImage, .83 * ease(limit((headerHeight + 240 - heroBounds.top - scrollOffset) / 238)));

  lastTime = easedScroll === scroll ? 0 : time;
  if (lastTime) requestFrame();
}

function requestFrame() {
  if (!animationFrame) animationFrame = requestAnimationFrame(renderFrame);
}

function syncMotion() {
  document.documentElement.classList.toggle('motion-ready', !motionPreference.matches);
  motionScene.classList.toggle('is-animated', !motionPreference.matches && !shortScreen.matches);
  motionScene.style.setProperty('--frame-count', motionCards.length);
  motionCards.forEach((card) => card.removeAttribute('style'));
  easedScroll = undefined;
  lastTime = 0;

  if (motionPreference.matches) {
    heroImage.removeAttribute('style');
    pixelWords.forEach(({ word }) => word.classList.remove('has-pixels'));
    revealGroups.forEach((group) => {
      group.shift = 0;
      group.targets.forEach((target) => target.removeAttribute('style'));
    });
  } else {
    document.querySelectorAll('.pixel-frame').forEach(addPixelLayers);
    document.fonts.ready.then(drawPixelWords);
  }

  requestFrame();
}

window.addEventListener('scroll', requestFrame, { passive: true });
window.addEventListener('resize', () => {
  drawPixelWords();
  requestFrame();
});
motionPreference.addEventListener('change', syncMotion);
shortScreen.addEventListener('change', syncMotion);
syncMotion();
