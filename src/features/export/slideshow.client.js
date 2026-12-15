// Intégré tel quel au diaporama exporté. JavaScript simple, sans dépendance.
(function () {
  var articles = Array.prototype.slice.call(document.querySelectorAll('article'));
  var byId = function (id) {
    return document.getElementById(id);
  };
  var scene = byId('scene');
  var slide = byId('diapo');
  var toggle = byId('lecture');
  var start = byId('start');
  var index = 0;
  var playing = false;
  var timer = 0;
  if (!articles.length) return;
  start.hidden = false;

  function duration(article) {
    var text = article.querySelector('.texte');
    var photos = article.querySelectorAll('img').length;
    // Le temps de lire : environ 15 caractères par seconde, plus 3 secondes par photo.
    return Math.min(45000, 4000 + (text ? text.textContent.length * 65 : 0) + photos * 3000);
  }
  function schedule() {
    clearTimeout(timer);
    if (!playing) return;
    timer = setTimeout(function () {
      if (index < articles.length - 1) show(index + 1);
      else setPlaying(false);
    }, duration(articles[index]));
  }
  function setPlaying(value) {
    playing = value;
    toggle.textContent = value ? toggle.dataset.pause : toggle.dataset.lire;
    schedule();
  }
  function show(target) {
    index = Math.max(0, Math.min(articles.length - 1, target));
    var copy = articles[index].cloneNode(true);
    copy.querySelectorAll('img').forEach(function (image) {
      image.loading = 'eager';
    });
    slide.replaceChildren(copy);
    slide.scrollTop = 0;
    byId('position').textContent = index + 1 + ' / ' + articles.length;
    byId('precedent').disabled = index === 0;
    byId('suivant').disabled = index === articles.length - 1;
    schedule();
  }
  function close() {
    setPlaying(false);
    scene.hidden = true;
    document.body.classList.remove('diaporama');
    if (document.fullscreenElement) document.exitFullscreen();
    articles[index].scrollIntoView({ block: 'center' });
    start.focus({ preventScroll: true });
  }
  start.addEventListener('click', function () {
    scene.hidden = false;
    document.body.classList.add('diaporama');
    if (scene.requestFullscreen) scene.requestFullscreen().catch(function () {});
    show(0);
    setPlaying(true);
    toggle.focus();
  });
  byId('precedent').addEventListener('click', function () {
    show(index - 1);
  });
  byId('suivant').addEventListener('click', function () {
    show(index + 1);
  });
  toggle.addEventListener('click', function () {
    if (!playing && index === articles.length - 1) show(0);
    setPlaying(!playing);
  });
  byId('quitter').addEventListener('click', close);
  document.addEventListener('keydown', function (event) {
    if (scene.hidden) return;
    if (event.key === 'ArrowRight') show(index + 1);
    else if (event.key === 'ArrowLeft') show(index - 1);
    else if (event.key === 'Escape') close();
  });
})();
