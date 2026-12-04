(() => {
  if (window.ScrollCraft) window.ScrollCraft.mount(document);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.querySelector('#motion');
  let motionOff = reduced.matches;
  try { motionOff = motionOff || localStorage.getItem('swag-reduced-motion') === 'true'; } catch {}
  function applyMotion() {
    document.documentElement.classList.toggle('motion-off', motionOff);
    motionButton.setAttribute('aria-pressed', String(motionOff));
    motionButton.textContent = motionOff ? 'Движение: выкл.' : 'Движение: вкл.';
    motionButton.setAttribute('aria-label', motionOff ? 'Включить анимацию' : 'Уменьшить анимацию');
  }
  applyMotion();
  motionButton.addEventListener('click', () => {motionOff = !motionOff; applyMotion(); try { localStorage.setItem('swag-reduced-motion', String(motionOff)); } catch {} requestTick();});
  reduced.addEventListener('change', e => {motionOff = e.matches; applyMotion();requestTick();});
  const photos = [...document.querySelectorAll('[data-depth]')];
  const inset = document.querySelector('.kostya-inset');
  const insetGrid = document.querySelector('.kostya-grid');
  let ticking = false;
  function update() {
    const y = window.scrollY;
    if (y < 1600) photos.forEach(photo => {
      const shift = motionOff ? 0 : Math.min(y, 1000) * Number(photo.dataset.depth);
      photo.style.transform = `translate3d(0,${shift}px,0) rotate(var(--rotate))`;
    });
    if (inset && insetGrid) {
      if (motionOff) {
        inset.style.transform = 'rotate(-8deg)';
      } else {
        const top = insetGrid.getBoundingClientRect().top + inset.offsetTop;
        const start = window.innerHeight * 0.88;
        const end = window.innerHeight * 0.18;
        const p = Math.max(0, Math.min(1, (start - top) / (start - end)));
        const ease = p * p * (3 - 2 * p);
        const travel = window.innerWidth <= 600
          ? Math.max(0, insetGrid.clientWidth - inset.clientWidth - 24)
          : Math.min(insetGrid.clientWidth * 0.25, 360);
        const x = travel * ease;
        const lift = -9 * Math.sin(Math.PI * p);
        const angle = -8 + 16 * ease + 2 * Math.sin(2 * Math.PI * p) * Math.sin(Math.PI * p);
        inset.style.transform = `translate3d(${x.toFixed(1)}px,${lift.toFixed(1)}px,0) rotate(${angle.toFixed(2)}deg)`;
      }
    }
    ticking = false;
  }
  function requestTick(){if(!ticking){requestAnimationFrame(update);ticking=true;}}
  window.addEventListener('scroll', requestTick, {passive:true});
  window.addEventListener('resize', requestTick, {passive:true});
  update();
  const tracks = {
    filki: {title:'Филки',date:'03 октября 2025',cover:'assets/filki.jpg',back:'assets/club.jpg',audio:'assets/filki.mp3',url:'https://music.apple.com/us/album/1843360528',description:'Два голоса, одна уверенная подача. Трек для тех моментов, когда весь город будто движется в твоём ритме.'},
    club: {title:'Жучий клубный',date:'12 сентября 2025',cover:'assets/club.jpg',back:'assets/filki.jpg',audio:'assets/zhuchiy-klubniy.mp3',url:'https://music.apple.com/us/album/1838926691',description:'Короткий трек с длинным послевкусием. Клубная энергия, лёгкость и полное ощущение, что эта ночь только начинается.'}
  };
  const audio = document.querySelector('#track-audio');
  const player = document.querySelector('.audio-player');
  const toggle = document.querySelector('#player-toggle');
  const progress = document.querySelector('#player-progress');
  const current = document.querySelector('#player-current');
  const duration = document.querySelector('#player-duration');
  const mute = document.querySelector('#player-mute');
  const status = document.querySelector('#player-status');
  let activeTrack = tracks.filki;
  const cachedAudio = new Map();
  const pendingAudio = new Map();
  const formatTime = seconds => Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '0:00';
  function updateProgress() {
    const length = Number.isFinite(audio.duration) ? audio.duration : 0;
    current.textContent = formatTime(audio.currentTime);
    duration.textContent = formatTime(length);
    progress.disabled = !length || audio.currentSrc !== cachedAudio.get(activeTrack.audio);
    progress.value = length ? Math.round(audio.currentTime / length * 1000) : 0;
    progress.style.setProperty('--progress', `${Number(progress.value) / 10}%`);
  }
  // The host serves MP3s without byte ranges. A local Blob URL makes seeking
  // reliable while the direct source can still start playing immediately.
  function prepareAudio(track) {
    if (cachedAudio.has(track.audio) || pendingAudio.has(track.audio)) return;
    const request = fetch(track.audio).then(response => {
      if (!response.ok) throw new Error('Audio download failed');
      return response.blob();
    }).then(blob => {
      const url = URL.createObjectURL(blob);
      cachedAudio.set(track.audio, url);
      if (activeTrack !== track) return;
      const position = audio.currentTime;
      const wasPlaying = !audio.paused;
      audio.pause();
      audio.addEventListener('loadedmetadata', () => {
        if (activeTrack !== track) return;
        audio.currentTime = Math.min(position, audio.duration || position);
        updateProgress();
        if (wasPlaying) audio.play().catch(() => { status.textContent = 'Нажмите воспроизведение ещё раз.'; });
      }, {once:true});
      audio.src = url;
      audio.load();
    }).catch(() => { if (activeTrack === track) status.textContent = 'Трек играет, но перемотка пока недоступна.'; })
      .finally(() => pendingAudio.delete(track.audio));
    pendingAudio.set(track.audio, request);
  }
  function updatePlayback() {
    const playing = !audio.paused && !audio.ended;
    player.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-label', `${playing ? 'Поставить на паузу' : 'Воспроизвести'} «${activeTrack.title}»`);
  }
  toggle.addEventListener('click', async () => {
    if (!audio.paused) { audio.pause(); return; }
    prepareAudio(activeTrack);
    try { await audio.play(); status.textContent = ''; }
    catch { status.textContent = 'Не удалось воспроизвести трек. Попробуйте ещё раз.'; updatePlayback(); }
  });
  progress.addEventListener('input', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) audio.currentTime = Number(progress.value) / 1000 * audio.duration;
    updateProgress();
  });
  mute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    mute.classList.toggle('is-muted', audio.muted);
    mute.setAttribute('aria-label', audio.muted ? 'Включить звук' : 'Выключить звук');
  });
  ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'ended'].forEach(event => audio.addEventListener(event, updateProgress));
  ['play', 'pause', 'ended'].forEach(event => audio.addEventListener(event, updatePlayback));
  audio.addEventListener('error', () => { status.textContent = 'Аудиофайл не загрузился.'; updatePlayback(); });
  updateProgress();
  if ('IntersectionObserver' in window) {
    const prepareObserver = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      prepareAudio(activeTrack);
      prepareObserver.disconnect();
    }, {rootMargin:'250px'});
    prepareObserver.observe(player);
  }
  const sleeves = document.querySelector('.sleeves');
  const releaseInfo = document.querySelector('#release-info');
  const covers = Object.fromEntries([...sleeves.querySelectorAll('[data-cover]')].map(img => [img.dataset.cover, img]));
  let coverTimer, copyTimer;
  document.querySelectorAll('[data-track]').forEach(button => button.addEventListener('click', () => {
    const t = tracks[button.dataset.track];
    if (t === activeTrack) return;
    const previousCover = sleeves.querySelector('.record-sleeve.is-active');
    const nextCover = covers[button.dataset.track];
    activeTrack = t;
    document.querySelectorAll('[data-track]').forEach(b=>{const selected=b===button;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
    clearTimeout(coverTimer);
    Object.values(covers).forEach(img => img.classList.remove('is-leaving'));
    previousCover.classList.remove('is-active');
    previousCover.classList.add('is-leaving');
    previousCover.setAttribute('aria-hidden', 'true');
    nextCover.classList.add('is-active');
    nextCover.removeAttribute('aria-hidden');
    coverTimer = setTimeout(() => previousCover.classList.remove('is-leaving'), motionOff ? 0 : 780);
    clearTimeout(copyTimer);
    releaseInfo.classList.add('is-changing');
    player.classList.add('is-switching');
    copyTimer = setTimeout(() => {
      document.querySelector('#release-info h3').textContent=t.title;
      document.querySelector('.release-date').textContent=t.date+' · Сингл';
      document.querySelector('.release-description').textContent=t.description;
      document.querySelector('#player-cover').src = t.cover;
      document.querySelector('#player-title').textContent = t.title;
      releaseInfo.classList.remove('is-changing');
      player.classList.remove('is-switching');
    }, motionOff ? 0 : 460);
    audio.pause();
    audio.src = cachedAudio.get(t.audio) || t.audio;
    audio.load();
    prepareAudio(t);
    progress.setAttribute('aria-label', 'Перемотка трека ' + t.title);
    status.textContent = '';
    updateProgress();
    updatePlayback();
    document.querySelector('#listen').href=t.url;
    document.querySelector('#listen').setAttribute('aria-label','Слушать '+t.title+' в Apple Music');
  }));
  // The intro is decorative and never blocks access, even if an image or font fails.
  setTimeout(()=>document.querySelector('.intro')?.remove(),2500);
})();
