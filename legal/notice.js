(() => {
  const key = 'tochka-start:storage-notice:v1';
  try {
    if (localStorage.getItem(key) === 'seen') return;
  } catch {
    // The notice can still be dismissed for this page when storage is disabled.
  }

  const details = new URL('./#cookies', document.currentScript.src);
  const notice = document.createElement('aside');
  notice.id = 'cookie-notice';
  notice.setAttribute('aria-label', 'Хранение данных в браузере');

  const message = document.createElement('p');
  message.textContent = 'Ответы и прогресс сохраняются в этом браузере. ';
  const link = document.createElement('a');
  link.href = details.href;
  link.textContent = 'О cookie и локальном хранилище';
  message.append(link);

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Понятно';
  button.addEventListener('click', () => {
    try {
      localStorage.setItem(key, 'seen');
    } catch {
      // Dismiss even when the browser prevents persistent storage.
    }
    notice.remove();
  });
  notice.append(message, button);
  document.body.append(notice);
})();
