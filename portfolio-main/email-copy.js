// The homepage "Email" button. Hovering shows the address in a small label
// under it; clicking copies the address, and the button and label say
// "Copied" for two seconds. No mail app, no pop-up. Without JavaScript the
// button is a plain mailto: link.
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

  function reset() {
    btn.classList.remove('is-copied', 'is-failed');
    if (status) status.textContent = '';
  }

  btn.addEventListener('click', function (e) {
    e.preventDefault();
    clearTimeout(timer);
    copy(email).then(function () {
      btn.classList.remove('is-failed');
      btn.classList.add('is-copied');
      if (status) status.textContent = 'Email address copied';
      timer = setTimeout(reset, 2000);
    }, function () {
      // Copy blocked: keep the address showing so it can be selected by hand.
      btn.classList.add('is-failed');
      if (status) status.textContent = email;
      timer = setTimeout(reset, 6000);
    });
  });
})();
