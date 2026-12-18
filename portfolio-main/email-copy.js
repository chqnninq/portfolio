// The email address under "Book a call": clicking it copies the address, the
// copy icon turns into a tick and "Copied" shows beside it for two seconds.
// No pop-up, no mail app. Without JavaScript it's a plain mailto: link.
(function () {
  var link = document.querySelector('[data-email]');
  if (!link) return;
  var email = link.getAttribute('data-email');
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

  link.addEventListener('click', function (e) {
    e.preventDefault();
    clearTimeout(timer);
    copy(email).then(function () {
      link.classList.add('is-copied');
      if (status) status.textContent = 'Email address copied';
      timer = setTimeout(function () {
        link.classList.remove('is-copied');
        if (status) status.textContent = '';
      }, 2000);
    }, function () {
      // Copy blocked: select the address so it can be copied by hand.
      var range = document.createRange();
      range.selectNodeContents(link.querySelector('span'));
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    });
  });
})();
