const day = 24 * 60 * 60 * 1000;
const privacyDuration = 7 * day;
const dreamDuration = 5000;
const storageKey = 'snovizor-night-v1';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const dreams = Array.from(document.querySelectorAll('#record-list li'), (entry) => ({
  id: entry.dataset.dream,
  time: entry.querySelector('time').dateTime,
  title: entry.querySelector('.record-name').textContent,
  image: entry.dataset.image,
  nightmare: entry.hasAttribute('data-nightmare'),
  entry
}));

function loadNight() {
  const initial = { recordedAt: Date.now(), hidden: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Number.isFinite(saved.recordedAt) || saved.recordedAt < 0 ||
        saved.recordedAt > Date.now() || !saved.hidden || typeof saved.hidden !== 'object') {
      return initial;
    }

    return {
      recordedAt: saved.recordedAt,
      hidden: Object.fromEntries(dreams.flatMap(({ id }) => (
        Number.isFinite(saved.hidden[id]) && saved.hidden[id] > Date.now() ? [[id, saved.hidden[id]]] : []
      )))
    };
  } catch {
    return initial;
  }
}

let night = loadNight();

function saveNight() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(night));
  } catch {
    // The sample night still works during the current visit.
  }
}

saveNight();

function isHidden(dream) {
  return (night.hidden[dream.id] || 0) > Date.now();
}

function availableDreams() {
  return dreams.filter((dream) => !isHidden(dream));
}

function canMark() {
  return Date.now() < night.recordedAt + day;
}

function formatMoment(timestamp) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(timestamp);
}

const scene = document.getElementById('demo-scene');
const surfaces = [...document.querySelectorAll('.surface-options button')];
const showButton = document.getElementById('show-dream');
const viewerStatus = document.getElementById('viewer-status');
const dreamImage = document.getElementById('dream-image');
const dreamCaption = document.getElementById('dream-caption');
const dreamSteps = document.getElementById('dream-steps');
const playbackActions = document.getElementById('playback-actions');
const pauseButton = document.getElementById('pause');
const skipNightmare = document.getElementById('skip-nightmare');
const afterSession = document.getElementById('after-session');
const sessionChoices = document.getElementById('session-choices');

let playback = 'idle';
let queue = [];
let currentIndex = 0;
let watched = [];
let guest = false;
let timer;
let deadline;
let remaining = dreamDuration;
let previewStarted = false;

function clearTimer() {
  clearTimeout(timer);
  timer = undefined;
}

function setDream(dream, show = true) {
  scene.dataset.lit = String(Boolean(dream && show));
  scene.dataset.nightmare = String(Boolean(dream?.nightmare));
  if (dream && dreamImage.getAttribute('src') !== dream.image) {
    dreamImage.src = dream.image;
    if (show && !reduceMotion.matches) {
      dreamImage.animate([{ opacity: .18 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
    }
  }
}

function setShowLabel(label) {
  showButton.textContent = label;
}

function updateControls() {
  const active = playback === 'playing' || playback === 'paused';
  const running = active || playback === 'clapping';
  setShowLabel(running ? 'Остановить показ' : playback === 'ended' ? 'Показать ещё раз' : 'Показать сон');
  playbackActions.hidden = !active;
  pauseButton.textContent = playback === 'paused' ? 'Продолжить' : 'Пауза';
  skipNightmare.hidden = !active || !queue[currentIndex]?.nightmare;

  if (active) {
    dreamSteps.replaceChildren(...queue.map((_, index) => {
      const step = document.createElement('span');
      step.classList.toggle('is-seen', index < currentIndex);
      step.classList.toggle('is-current', index === currentIndex);
      return step;
    }));
  } else {
    dreamSteps.replaceChildren();
  }
}

function cancelSequence() {
  clearTimer();
  scene.dataset.clapping = 'false';
  scene.dataset.opening = 'false';
  afterSession.hidden = true;
}

function showReady() {
  cancelSequence();
  playback = 'idle';
  const first = availableDreams()[0];
  setDream(first);
  viewerStatus.textContent = 'Два хлопка — и сон снова здесь.';
  dreamCaption.textContent = first ? `${first.time} · ${first.title}` : 'Пока нет доступных снов.';
  updateControls();
}

function tapPillow(next) {
  scene.dataset.clapping = 'true';
  timer = setTimeout(() => {
    scene.dataset.clapping = 'false';
    next();
  }, reduceMotion.matches ? 50 : 1120);
}

function showPreview() {
  if (previewStarted || playback !== 'idle') return;
  previewStarted = true;
  const first = availableDreams()[0];
  if (!first) return;
  if (reduceMotion.matches) return;
  setDream(first, false);
  // Start with the same courtyard seen later in the room.
  if (first.id === 'street') scene.dataset.opening = 'true';
  playback = 'preview';
  timer = setTimeout(() => {
    scene.dataset.opening = 'false';
    tapPillow(() => {
      if (playback !== 'preview') return;
      showReady();
    });
  }, first.id === 'street' ? 850 : 150);
}

function displayCurrentDream() {
  const dream = queue[currentIndex];
  if (!dream) {
    finishShowing();
    return;
  }
  setDream(dream);
  if (!watched.some((item) => item.id === dream.id)) watched.push(dream);
  viewerStatus.textContent = playback === 'paused' ? 'Показ на паузе.' : 'Идёт показ.';
  dreamCaption.textContent = `${dream.time} · ${dream.title}${dream.nightmare ? ' · Кошмар' : ''}`;
  updateControls();
  if (playback === 'playing') scheduleNext();
}

function scheduleNext() {
  clearTimer();
  deadline = performance.now() + remaining;
  timer = setTimeout(nextDream, remaining);
}

function startShowing(asGuest = false) {
  previewStarted = true;
  cancelSequence();
  guest = asGuest;
  queue = availableDreams();
  watched = [];
  currentIndex = 0;
  remaining = dreamDuration;

  if (!queue.length) {
    playback = 'ended';
    setDream(null);
    viewerStatus.textContent = 'Показ закончился.';
    dreamCaption.textContent = 'Пока нет доступных снов.';
    updateControls();
    return;
  }

  playback = 'clapping';
  setDream(queue[0], false);
  viewerStatus.textContent = 'Два хлопка по подушке.';
  dreamCaption.textContent = '';
  updateControls();
  tapPillow(() => {
    if (playback !== 'clapping') return;
    playback = 'playing';
    displayCurrentDream();
  });
}

function nextDream() {
  clearTimer();
  currentIndex += 1;
  remaining = dreamDuration;
  if (currentIndex >= queue.length) finishShowing();
  else displayCurrentDream();
}

function finishShowing() {
  clearTimer();
  playback = 'ended';
  setDream(null);
  viewerStatus.textContent = 'Показ закончился.';
  dreamCaption.textContent = '';
  if (playbackActions.contains(document.activeElement)) showButton.focus({ preventScroll: true });
  updateControls();

  if (!guest && watched.length && canMark()) {
    timer = setTimeout(() => {
      sessionChoices.replaceChildren(...watched.filter((dream) => !isHidden(dream)).map((dream) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button button-outline';
        button.textContent = dream.title;
        button.addEventListener('click', () => {
          selectDream(dream.id);
          changeMark(dream);
          document.getElementById('record').scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth' });
          document.getElementById('hide-dream').focus({ preventScroll: true });
        });
        return button;
      }));
      afterSession.hidden = !sessionChoices.children.length;
    }, reduceMotion.matches ? 100 : 1800);
  }
}

function stopShowing() {
  showReady();
  viewerStatus.textContent = 'Показ остановлен.';
}

function togglePlayback() {
  if (playback === 'playing') {
    remaining = Math.max(0, deadline - performance.now());
    clearTimer();
    playback = 'paused';
    viewerStatus.textContent = 'Показ на паузе.';
  } else if (playback === 'paused') {
    playback = 'playing';
    viewerStatus.textContent = 'Идёт показ.';
    scheduleNext();
  }
  updateControls();
}

surfaces.forEach((surface) => {
  surface.addEventListener('click', () => {
    scene.dataset.surface = surface.dataset.surface;
    surfaces.forEach((option) => option.setAttribute('aria-pressed', String(option === surface)));
  });
});

showButton.addEventListener('click', () => {
  if (['playing', 'paused', 'clapping'].includes(playback)) stopShowing();
  else startShowing();
});
pauseButton.addEventListener('click', togglePlayback);
skipNightmare.addEventListener('click', () => {
  if (queue[currentIndex]?.nightmare && ['playing', 'paused'].includes(playback)) nextDream();
});

const archiveImage = document.getElementById('archive-image');
const archiveTitle = document.getElementById('archive-title');
const archiveStatus = document.getElementById('archive-status');
const archiveDeadline = document.getElementById('archive-deadline');
const archiveNote = document.getElementById('archive-note');
const hideButton = document.getElementById('hide-dream');
let selectedDream = dreams[0];

function renderArchive() {
  dreams.forEach((dream) => {
    dream.entry.querySelector('button').setAttribute('aria-pressed', String(dream === selectedDream));
    const status = dream.entry.querySelector('.record-state');
    status.textContent = isHidden(dream) ? 'Скрыт до ' + formatMoment(night.hidden[dream.id]) : '';
  });

  if (archiveImage.getAttribute('src') !== selectedDream.image) archiveImage.src = selectedDream.image;
  archiveImage.alt = selectedDream.title;
  archiveTitle.textContent = `${selectedDream.time} · ${selectedDream.title}`;
  const hidden = isHidden(selectedDream);

  archiveStatus.textContent = hidden ? 'Скрыт до ' + formatMoment(night.hidden[selectedDream.id]) + '.' : 'Доступен для показа.';
  hideButton.textContent = hidden ? 'Вернуть в показ' : 'Отметить как неловкий';
  hideButton.disabled = !hidden && !canMark();
  hideButton.setAttribute('aria-pressed', String(hidden));
  archiveDeadline.textContent = canMark()
    ? 'Отметить можно до ' + formatMoment(night.recordedAt + day) + '.'
    : 'Время для новых отметок этой ночи истекло.';

  const hiddenDreams = dreams.filter(isHidden);
  archiveNote.textContent = hiddenDreams.length
    ? 'Посмотрите, что увидит другой человек. Показ пройдёт без скрытых эпизодов.'
    : 'Отметку можно поставить в течение суток. Сон будет скрыт на семь дней.';
}

function selectDream(id) {
  selectedDream = dreams.find((dream) => dream.id === id) || dreams[0];
  renderArchive();
}

function changeMark(dream) {
  if (isHidden(dream)) delete night.hidden[dream.id];
  else if (canMark()) night.hidden[dream.id] = Date.now() + privacyDuration;
  else return;

  saveNight();
  renderArchive();
  previewStarted = true;
  showReady();
}

dreams.forEach((dream) => {
  dream.entry.querySelector('button').addEventListener('click', () => selectDream(dream.id));
});
hideButton.addEventListener('click', () => changeMark(selectedDream));

document.getElementById('guest-replay').addEventListener('click', () => {
  document.getElementById('how').scrollIntoView({ behavior: 'instant', block: 'center' });
  showButton.focus({ preventScroll: true });
  startShowing(true);
});

window.addEventListener('storage', (event) => {
  if (event.key !== storageKey) return;
  night = loadNight();
  renderArchive();
  showReady();
});

setInterval(() => {
  if (!document.hidden) renderArchive();
}, 30000);

const orderDialog = document.getElementById('order-dialog');
const orderStatus = document.getElementById('order-status');
const orderButton = document.getElementById('order-button');
const confirmOrder = document.getElementById('confirm-order');

orderButton.addEventListener('click', () => {
  orderDialog.showModal();
});
confirmOrder.addEventListener('click', () => {
  try {
    localStorage.setItem('snovizor-demo-order', String(Date.now()));
  } catch {}
  confirmOrder.disabled = true;
  confirmOrder.textContent = 'Заказ подтверждён';
  orderStatus.textContent = 'Заказ сохранён в демо. Оплата не требуется.';
});

renderArchive();
showReady();

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    showPreview();
  }, { threshold: .35 });
  observer.observe(scene);
} else {
  showPreview();
}
