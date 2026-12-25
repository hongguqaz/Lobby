/* Runs before anything is painted: the stored light or dark theme, and the room's key (../assets/gate.js), as in the other rooms.
   Until it is given the page stays hidden and reads nothing (board.js waits for it); the numbers need the token besides. */
(function () {
  try {
    var theme = localStorage.getItem('lobby-theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  } catch (e) { /* no storage */ }
  LobbyGate.require('market-board-facade', 'Market Board Facade');
  document.documentElement.dataset.gate = 'asked';          // without this mark board.js reads nothing
})();
