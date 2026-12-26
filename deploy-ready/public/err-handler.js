window.onerror = function (msg, src, line, col) {
  try { var s = document.getElementById('js-state'); if (s) s.textContent = 'ошибка: ' + msg; } catch (e) {}
};
document.addEventListener('DOMContentLoaded', function () {
  try {
    var s = document.getElementById('js-state');
    if (s) s.textContent = (typeof window.localTeamSearch === 'function') ? 'поиск: локальный OK' : 'нет поиска';
  } catch (e) {}
});
window.addEventListener('unhandledrejection', function (e) {
  try { var s = document.getElementById('js-state'); if (s) s.textContent = 'ошибка: ' + (e.reason && e.reason.message ? e.reason.message : e.reason); } catch (er) {}
});