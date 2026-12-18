// Light/dark switch. The page's inline <head> script has already set
// <html data-theme> from the saved choice (or the system setting), so this
// file only handles clicks and keeps the button label in sync.
(function () {
  var root = document.documentElement;

  // Transitions stay off while the page loads (see :root[data-loading] in
  // styles.css), so a hover style picked up on arrival — e.g. the cursor still
  // resting on the link just clicked — snaps on instead of visibly fading in.
  function doneLoading() {
    requestAnimationFrame(function () {
      setTimeout(function () {
        delete root.dataset.loading;
      }, 150);
    });
  }
  if (document.readyState === 'complete') doneLoading();
  else window.addEventListener('load', doneLoading);

  // Start the fade-in (see :root[data-reveal-wait] in styles.css) once the
  // font and the images inside faded elements are ready, so it plays at full
  // length on a first visit too. The <head> script also clears it after 2.5s.
  function startReveal() {
    requestAnimationFrame(function () {
      delete root.dataset.revealWait;
    });
  }
  var waits = [];
  if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
  document.querySelectorAll('.reveal img').forEach(function (img) {
    if (img.complete) return;
    waits.push(new Promise(function (done) {
      img.addEventListener('load', done);
      img.addEventListener('error', done);
    }));
  });
  Promise.all(waits).then(startReveal, startReveal);

  var button = document.querySelector('.theme-toggle');
  if (!button) return;

  function label() {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    button.setAttribute('aria-label', 'Switch to ' + next + ' mode');
    button.title = 'Switch to ' + next + ' mode';
  }

  // Switching fades the whole page from one theme to the other (0.3s,
  // see "Theme fade" in styles.css). Browsers without view transitions, or
  // with reduced motion on, just switch.
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function apply(next) {
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch (e) {}
    label();
  }

  button.addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (document.startViewTransition && !reduce.matches) {
      document.startViewTransition(function () { apply(next); });
    } else {
      apply(next);
    }
  });

  label();
})();
