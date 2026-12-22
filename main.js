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
  }).format(timestamp).replace(/ в /g, " в ");
}

const scene = document.getElementById('demo-scene');
const surfaces = [...document.querySelectorAll('.surface-options button')];
const showButton = document.getElementById('show-dream');
const viewerStatus = document.getElementById('viewer-status');
const dreamImage = document.getElementById('dream-image');
const previousDreamImage = document.getElementById('previous-dream-image');
const showLabel = showButton.querySelector('.show-label');
const dreamCaption = document.getElementById('dream-caption');
const dreamSteps = document.getElementById('dream-steps');
const playbackActions = document.getElementById('playback-actions');
const pauseButton = document.getElementById('pause');
const skipNightmare = document.getElementById('skip-nightmare');
const afterSession = document.getElementById('after-session');
const sessionChoices = document.getElementById('session-choices');
const questionHint = document.getElementById('question-hint');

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
  const wasLit = scene.dataset.lit === 'true';
  const shouldLight = Boolean(dream && show);
  const oldSource = dreamImage.getAttribute('src');
  const changed = Boolean(dream && oldSource !== dream.image);

  scene.dataset.lit = String(shouldLight);
  scene.dataset.nightmare = String(Boolean(dream?.nightmare));
  if (!shouldLight || changed) {
    dreamImage.getAnimations().forEach((animation) => animation.cancel());
    previousDreamImage.getAnimations().forEach((animation) => animation.cancel());
  }
  if (!changed) return;

  dreamImage.src = dream.image;
  if (wasLit && shouldLight && !reduceMotion.matches) {
    previousDreamImage.src = oldSource;
    const duration = 630;
    const easing = 'cubic-bezier(.22,.7,.21,1)';
    previousDreamImage.animate([
      { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' },
      { opacity: 0, transform: 'translateX(-4%) scale(1.055) rotateY(8deg)', filter: 'blur(8px)' }
    ], { duration, easing });
    dreamImage.animate([
      { opacity: .16, transform: 'translateX(3%) scale(1.06) rotateY(-7deg)', filter: 'blur(7px)' },
      { opacity: 1, transform: 'none', filter: 'blur(0px)' }
    ], { duration, easing });
  }
}

function setShowLabel(label) {
  showLabel.textContent = label;
  showButton.dataset.running = String(['playing', 'paused', 'clapping'].includes(playback));
}

function updateControls() {
  const active = playback === 'playing' || playback === 'paused';
  const running = active || playback === 'clapping';
  setShowLabel(running ? 'Остановить показ' : playback === 'ended' ? 'Показать ещё раз' : 'Посмотреть свой сон');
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
  viewerStatus.textContent = 'Два хлопка — и сон снова здесь.';
  dreamCaption.textContent = first ? `${first.time} · ${first.title}` : 'Пока нет доступных снов.';
  updateControls();
}

function tapPillow(dream, next) {
  scene.dataset.clapping = 'true';
  const reduced = reduceMotion.matches;
  timer = setTimeout(() => {
    setDream(dream);
    timer = setTimeout(() => {
      scene.dataset.clapping = 'false';
      next();
    }, reduced ? 50 : 450);
  }, reduced ? 350 : 670);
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
    tapPillow(first, () => {
      if (playback !== 'preview') return;
      showReady();
    });
  }, first.id === 'street' ? 1050 : 150);
}

function displayCurrentDream() {
  const dream = queue[currentIndex];
  if (!dream) {
    finishShowing();
    return;
  }
  setDream(dream);
  if (!watched.some((item) => item.id === dream.id)) watched.push(dream);
  viewerStatus.textContent = playback === 'paused' ? 'Показ на паузе.' : 'Идёт показ.';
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
  queue.forEach((dream) => {
    const image = new Image();
    image.src = dream.image;
  });
  watched = [];
  currentIndex = 0;
  remaining = dreamDuration;

  if (!queue.length) {
    playback = 'ended';
    setDream(null);
    viewerStatus.textContent = 'Показ закончился.';
    dreamCaption.textContent = asGuest ? '' : 'Пока нет доступных снов.';
    updateControls();
    return;
  }

  playback = 'clapping';
  setDream(queue[0], false);
  viewerStatus.textContent = 'Два хлопка по подушке.';
  dreamCaption.textContent = '';
  updateControls();
  tapPillow(queue[0], () => {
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

  if (!guest && watched.length) {
    timer = setTimeout(() => {
      questionHint.textContent = canMark()
        ? 'Выберите сон, чтобы скрыть его на семь дней.'
        : 'Сутки с этой записи уже прошли. Можно начать новую демо-ночь.';
      sessionChoices.replaceChildren(...watched.filter((dream) => !isHidden(dream)).map((dream) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button button-outline';
        button.textContent = dream.title;
        button.addEventListener('click', () => {
          selectDream(dream.id);
          if (canMark()) changeMark(dream);
          document.getElementById('record').scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth' });
          (canMark() ? hideButton : newNightButton).focus({ preventScroll: true });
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
    viewerStatus.textContent = 'Показ на паузе.';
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
const newNightButton = document.getElementById('new-night');
const guestDeck = document.getElementById('guest-deck');
const guestDeckCards = [...guestDeck.querySelectorAll('.guest-card')];
const guestDeckCaption = document.getElementById('guest-deck-caption');
let selectedDream = dreams[0];

function renderArchive() {
  dreams.forEach((dream) => {
    dream.entry.querySelector('button').setAttribute('aria-pressed', String(dream === selectedDream));
    const status = dream.entry.querySelector('.record-state');
    status.textContent = isHidden(dream) ? 'Скрыт до ' + formatMoment(night.hidden[dream.id]) : '';
  });

  if (archiveImage.getAttribute('src') !== selectedDream.image) archiveImage.src = selectedDream.image;
  archiveImage.alt = selectedDream.title;
  archiveTitle.textContent = `${selectedDream.time} · ${selectedDream.title}`;
  const hidden = isHidden(selectedDream);

  archiveStatus.textContent = hidden ? 'Скрыт до ' + formatMoment(night.hidden[selectedDream.id]) + '.' : 'Доступен для показа.';
  hideButton.textContent = hidden ? 'Вернуть в показ' : 'Отметить как неловкий';
  hideButton.disabled = !hidden && !canMark();
  newNightButton.hidden = canMark();
  archiveDeadline.textContent = canMark()
    ? 'Отметить можно до ' + formatMoment(night.recordedAt + day) + '.'
    : 'Первые 24 часа после записи уже прошли.';

  const visibleDreams = availableDreams();
  const visibleIds = visibleDreams.map((dream) => dream.id);
  guestDeck.dataset.count = String(visibleDreams.length);
  guestDeckCards.forEach((card) => {
    const index = visibleIds.indexOf(card.dataset.forDream);
    card.hidden = index === -1;
    if (index !== -1) {
      card.style.setProperty('--deck-position', String(index - (visibleIds.length - 1) / 2));
      card.style.setProperty('--deck-index', String(index));
    }
  });
  guestDeckCaption.textContent = visibleDreams.length
    ? 'Эпизоды в порядке показа'
    : 'В этой ночи нет доступных эпизодов';
  const count = visibleDreams.length;
  archiveNote.textContent = count === 3 ? ''
    : count === 2 ? 'Зрителю доступны два сна.'
    : count === 1 ? 'Зрителю доступен один сон.'
    : 'Все сны этой ночи скрыты.';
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
newNightButton.addEventListener('click', () => {
  night = { recordedAt: Date.now(), hidden: {} };
  saveNight();
  selectDream(dreams[0].id);
  previewStarted = true;
  showReady();
  hideButton.focus({ preventScroll: true });
});

document.getElementById('guest-replay').addEventListener('click', () => {
  const desktop = matchMedia('(min-width: 861px)').matches;
  document.getElementById(desktop ? 'intro' : 'how').scrollIntoView({ behavior: 'instant', block: desktop ? 'start' : 'center' });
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

const skipExample = document.getElementById('skip-example');
const skipStage = document.querySelector('.skip-stage');
const skipExampleStatus = document.getElementById('skip-example-status');
const exampleNightmare = dreams.find((dream) => dream.nightmare);
const exampleNext = dreams[dreams.indexOf(exampleNightmare) + 1];

const nightmareCard = skipStage.querySelector('.skip-card-nightmare');
const nightmareImage = nightmareCard.querySelector('img');
const nightmareCanvas = nightmareCard.querySelector('canvas');
const nextCard = skipStage.querySelector('.skip-card-next');
const dissolveDuration = 1800;
let dissolving = false;

// Draw the intact photograph first, then release tiny fragments using its sampled colours.
function dissolveNightmare() {
  if (reduceMotion.matches || !nightmareImage.complete || !nightmareImage.naturalWidth) return Promise.resolve();
  const width = nightmareImage.clientWidth;
  const height = nightmareImage.clientHeight;
  if (!width || !height) return Promise.resolve();
  const marginX = width * .28;
  const marginY = height * .4;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  nightmareCanvas.width = Math.ceil((width + 2 * marginX) * density);
  nightmareCanvas.height = Math.ceil((height + 2 * marginY) * density);
  const context = nightmareCanvas.getContext('2d');
  if (!context) return Promise.resolve();
  context.scale(density, density);

  const tileSize = Math.max(3, width / 108);
  const columns = Math.ceil(width / tileSize);
  const rows = Math.ceil(height / tileSize);
  const sample = document.createElement('canvas');
  sample.width = columns;
  sample.height = rows;
  const sampleContext = sample.getContext('2d', { willReadFrequently: true });
  if (!sampleContext) return Promise.resolve();
  sampleContext.drawImage(nightmareImage, 0, 0, columns, rows);
  const colors = sampleContext.getImageData(0, 0, columns, rows).data;
  const grains = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = column * tileSize;
      const y = row * tileSize;
      const index = (row * columns + column) * 4;
      grains.push({
        x, y,
        width: Math.min(tileSize, width - x),
        height: Math.min(tileSize, height - y),
        color: `rgb(${colors[index]}, ${colors[index + 1]}, ${colors[index + 2]})`,
        start: Math.random() * .52 + column / columns * .08,
        driftX: (x / width - .5) * width * .28 + (Math.random() - .5) * width * .3,
        driftY: (y / height - .5) * height * .35 + (Math.random() - .5) * height * .65,
        size: .45 + Math.random() * .55
      });
    }
  }

  function drawFrame(progress) {
    context.globalAlpha = 1;
    context.clearRect(0, 0, width + marginX * 2, height + marginY * 2);
    context.drawImage(nightmareImage, marginX, marginY, width, height);
    grains.forEach((grain) => {
      if (progress >= grain.start) context.clearRect(marginX + grain.x, marginY + grain.y, grain.width + .2, grain.height + .2);
    });
    grains.forEach((grain) => {
      if (progress < grain.start) return;
      const travel = Math.min(1, (progress - grain.start) / (1 - grain.start));
      const eased = 1 - (1 - travel) ** 2;
      const size = tileSize * grain.size * (1 - travel * .65);
      context.fillStyle = grain.color;
      context.globalAlpha = (1 - travel) ** 1.25;
      context.beginPath();
      context.arc(marginX + grain.x + grain.driftX * eased + size / 2, marginY + grain.y + grain.driftY * eased + size / 2, size / 2, 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;
  }

  drawFrame(0);
  nightmareCanvas.hidden = false;
  skipStage.dataset.dissolving = 'true';
  return new Promise((resolve) => {
    let started;
    function frame(timestamp) {
      started ??= timestamp;
      const progress = Math.min(1, (timestamp - started) / dissolveDuration);
      drawFrame(progress);
      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

function setExampleSkipped(skipped) {
  skipStage.dataset.skipped = String(skipped);
  nightmareCard.setAttribute('aria-hidden', String(skipped));
  nextCard.setAttribute('aria-hidden', String(!skipped));
  const example = skipped ? exampleNext : exampleNightmare;
  skipExampleStatus.textContent = `${example.time} · ${example.title}`;
  skipExample.firstChild.textContent = skipped ? 'Повторить пример ' : 'Пропустить кошмар ';
  skipExample.querySelector('span').textContent = skipped ? '↺' : '→';
}

skipExample.addEventListener('click', async () => {
  if (dissolving) return;
  if (skipStage.dataset.skipped === 'true') {
    setExampleSkipped(false);
    return;
  }

  dissolving = true;
  skipExample.setAttribute('aria-disabled', 'true');
  skipExample.firstChild.textContent = 'Кошмар растворяется… ';
  try {
    await dissolveNightmare();
  } catch {
    // If the canvas cannot be rendered, the next dream still becomes available.
  } finally {
    setExampleSkipped(true);
    nightmareCanvas.hidden = true;
    delete skipStage.dataset.dissolving;
    skipExample.removeAttribute('aria-disabled');
    dissolving = false;
  }
});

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
  orderStatus.textContent = 'Заказ сохранён в демо. Оплата не требуется.';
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
