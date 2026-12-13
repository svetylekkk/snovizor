const dreams = Array.from(document.querySelectorAll('#record-list li'), (entry) => ({
  time: entry.querySelector('time').dateTime,
  title: entry.querySelector('span').textContent,
  image: entry.dataset.image,
  nightmare: entry.hasAttribute('data-nightmare')
}));

const dreamDuration = 8500;
const scene = document.getElementById('demo-scene');
const surfaces = [...document.querySelectorAll('.surface-options button')];
const showButton = document.getElementById('show-dream');
const viewerStatus = document.getElementById('viewer-status');
const dreamImage = document.getElementById('dream-image');
const dreamCaption = document.getElementById('dream-caption');
const dreamSteps = [...document.querySelectorAll('.dream-steps span')];
const playbackActions = document.getElementById('playback-actions');
const pauseButton = document.getElementById('pause');
const skipNightmare = document.getElementById('skip-nightmare');

let playback = 'idle';
let currentDream = 0;
let remaining = dreamDuration;
let endTime;
let advanceTimer;

function paintViewer() {
  const hasDream = playback === 'playing' || playback === 'paused';
  const dream = dreams[currentDream];

  scene.dataset.lit = String(hasDream);
  scene.dataset.nightmare = String(Boolean(dream.nightmare));
  showButton.textContent = hasDream ? 'Остановить показ' : 'Показать сон';
  if (!hasDream && playbackActions.contains(document.activeElement)) showButton.focus({ preventScroll: true });
  playbackActions.hidden = !hasDream;
  skipNightmare.setAttribute('aria-disabled', String(!hasDream || !dream.nightmare));
  pauseButton.textContent = playback === 'paused' ? 'Продолжить' : 'Пауза';

  dreamSteps.forEach((step, index) => {
    step.classList.toggle('is-seen', playback === 'ended' || (hasDream && index < currentDream));
    step.classList.toggle('is-current', hasDream && index === currentDream);
  });

  if (hasDream) {
    if (dreamImage.getAttribute('src') !== dream.image) dreamImage.src = dream.image;
    dreamCaption.textContent = `${dream.time} · ${dream.title}${dream.nightmare ? ' · Кошмар' : ''}`;
  } else {
    dreamCaption.textContent = playback === 'ended' ? 'Показ закончился' : 'Три сна за\u00a0одну ночь';
  }
}

function scheduleNext() {
  clearTimeout(advanceTimer);
  endTime = performance.now() + remaining;
  advanceTimer = setTimeout(nextDream, remaining);
}

function startShowing() {
  playback = 'playing';
  currentDream = 0;
  remaining = dreamDuration;
  viewerStatus.textContent = 'Идёт показ.';
  paintViewer();
  scheduleNext();
}

function nextDream() {
  clearTimeout(advanceTimer);
  remaining = dreamDuration;
  currentDream += 1;

  if (currentDream === dreams.length) {
    currentDream -= 1;
    playback = 'ended';
    viewerStatus.textContent = 'Можно посмотреть ещё раз.';
  }

  paintViewer();
  if (playback === 'playing') scheduleNext();
}

function stopShowing() {
  clearTimeout(advanceTimer);
  playback = 'idle';
  viewerStatus.textContent = 'Показ остановлен.';
  paintViewer();
}

function togglePlayback() {
  if (playback === 'playing') {
    remaining = Math.max(0, endTime - performance.now());
    clearTimeout(advanceTimer);
    playback = 'paused';
    viewerStatus.textContent = 'Показ на\u00a0паузе.';
  } else {
    playback = 'playing';
    viewerStatus.textContent = 'Идёт показ.';
    scheduleNext();
  }
  paintViewer();
}

surfaces.forEach((surface) => {
  surface.addEventListener('click', () => {
    scene.dataset.surface = surface.dataset.surface;
    surfaces.forEach((option) => option.setAttribute('aria-pressed', String(option === surface)));
  });
});

showButton.addEventListener('click', () => {
  if (playback === 'playing' || playback === 'paused') stopShowing();
  else startShowing();
});

pauseButton.addEventListener('click', togglePlayback);
skipNightmare.addEventListener('click', () => {
  if (skipNightmare.getAttribute('aria-disabled') === 'false') nextDream();
});

paintViewer();

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    });
  }, { threshold: .05 });

  document.querySelectorAll('[data-reveal]').forEach((target) => {
    if (target.getBoundingClientRect().top >= window.innerHeight) revealObserver.observe(target);
  });
}
