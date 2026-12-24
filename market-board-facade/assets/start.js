/* Runs before anything is painted: the stored light or dark theme, and the room's key if gate.js has one for it (it has none now:
   the board shows no numbers without a token anyway).  To lock the room like the others, add a key for 'market-board-facade' in
   ../assets/gate.js and set locked: true in ../assets/rooms.js; nothing has to change here. */
(function () {
  try {
    var theme = localStorage.getItem('lobby-theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  } catch (e) { /* no storage */ }
  LobbyGate.require('market-board-facade', 'Market Board Facade');
})();
