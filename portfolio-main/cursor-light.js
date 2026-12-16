// Cursor light: a faint grid of square dots, like the homepage chessboard's,
// shows up around the pointer anywhere on the page. This script only tracks
// the pointer (as --cursor-x / --cursor-y on <html>) and switches the effect
// on and off; the look is in styles.css under "Cursor light".
//
// Mouse and trackpad only: touch screens have no pointer to follow.
(function () {
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  var root = document.documentElement;
  var x = 0, y = 0, raf = 0;

  function apply() {
    raf = 0;
    root.style.setProperty('--cursor-x', x + 'px');
    root.style.setProperty('--cursor-y', y + 'px');
    root.classList.add('cursor-light-on');
  }

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    x = e.clientX;
    y = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });

  // Fade out when the pointer leaves the window.
  root.addEventListener('mouseleave', function () {
    root.classList.remove('cursor-light-on');
  });
})();
