// The homepage "Email" button: clicking it copies the address and the button
// opens up to show it, with a tick for a moment. No mail app, no pop-up.
// Without JavaScript it's a plain mailto: link.
(function () {
  var btn = document.querySelector('[data-email]');
  if (!btn) return;
  var email = btn.getAttribute('data-email');
  var status = document.querySelector('[data-email-status]');
  var timer = 0;

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    // Older browsers / plain http: copy through a hidden text field.
    return new Promise(function (resolve, reject) {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(t);
      ok ? resolve() : reject();
    });
  }

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    btn.classList.add('is-open'); // the address stays visible after this
    copy(email).then(function () {
      btn.classList.add('is-copied');
      if (status) status.textContent = 'Email address copied';
      clearTimeout(timer);
      timer = setTimeout(function () {
        btn.classList.remove('is-copied');
        if (status) status.textContent = '';
      }, 2000);
    }, function () {
      // Copy blocked: the address is showing, so it can still be selected by hand.
      if (status) status.textContent = email;
    });
  });
})();
