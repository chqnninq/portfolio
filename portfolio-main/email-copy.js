// The homepage "Email" button. It opens a small message card instead of
// jumping straight to the mail app. The site has no server to send from, so
// "Send" opens the visitor's mail app with the message already filled in.
// Clicking the address copies it. Without JavaScript the button is a plain
// mailto: link.
(function () {
  var EMAIL = 'channingc421@gmail.com';
  var open = document.querySelector('[data-email-open]');
  var dialog = document.querySelector('dialog.note');
  if (!open || !dialog || typeof dialog.showModal !== 'function') return;

  var form = dialog.querySelector('form');
  var text = dialog.querySelector('textarea');
  var send = dialog.querySelector('button[type="submit"]');
  var status = dialog.querySelector('.note-status');
  var copy = dialog.querySelector('[data-email-copy]');
  var timer = 0;

  function say(msg, ms) {
    status.textContent = msg;
    clearTimeout(timer);
    if (ms) timer = setTimeout(function () { status.textContent = 'esc to close'; }, ms);
  }

  open.addEventListener('click', function (e) {
    e.preventDefault();
    say('esc to close');
    dialog.showModal();
    text.focus();
  });

  text.addEventListener('input', function () {
    send.disabled = !text.value.trim();
  });

  // Enter sends; Shift+Enter is a new line.
  text.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!send.disabled) form.requestSubmit();
    }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var body = text.value.trim();
    if (!body) return;
    window.location.href = 'mailto:' + EMAIL +
      '?subject=' + encodeURIComponent('Hello from channingchen.me') +
      '&body=' + encodeURIComponent(body);
    say('Opening your mail app…', 2500);
  });

  dialog.querySelector('[data-email-cancel]').addEventListener('click', function () {
    dialog.close();
  });

  // Clicking the dimmed backdrop (outside the card) closes it.
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) dialog.close();
  });

  copy.addEventListener('click', function () {
    var done = function () { say('Email copied', 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(EMAIL).then(done, function () { say(EMAIL); });
    } else {
      say(EMAIL);
    }
  });
})();
