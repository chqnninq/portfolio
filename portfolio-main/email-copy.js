// The email address at the end of the homepage bio: clicking it copies the
// address and "(copied)" shows after it for two seconds. Without JavaScript
// (or if copying is blocked) it's a plain mailto: link.
(function () {
  var link = document.querySelector('[data-email]');
  if (!link || !navigator.clipboard || !window.isSecureContext) return;
  var email = link.getAttribute('data-email');
  var note = document.querySelector('.email-copied');
  var status = document.querySelector('[data-email-status]');
  var timer = 0;

  link.addEventListener('click', function (e) {
    e.preventDefault();
    navigator.clipboard.writeText(email).then(function () {
      clearTimeout(timer);
      if (note) note.classList.add('is-on');
      if (status) status.textContent = 'Email address copied';
      timer = setTimeout(function () {
        if (note) note.classList.remove('is-on');
        if (status) status.textContent = '';
      }, 2000);
    }, function () {
      window.location.href = link.href; // copy blocked: fall back to the mail app
    });
  });
})();
