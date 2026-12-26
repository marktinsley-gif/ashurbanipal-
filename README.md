# Ashurbanipal playtest

A playtest app for a dice-driven euro board game set in the Near East around 650 BC.
Up to four players, against computer opponents or friends online.

Plain HTML, CSS and JavaScript modules, with no build step: GitHub Pages serves the
repository as it is. Open `index.html` through any web server to run it locally.

Online play: one device hosts and sends friends a link (`?table=` and a five-letter code), or just the code.
Devices connect directly to each other with [PeerJS](https://peerjs.com) (WebRTC),
using PeerJS's free public server only to introduce them. Some strict networks, such
as some work or school Wi-Fi, block these direct connections.

`js/vendor/peerjs.min.js` is PeerJS 1.5.5 (MIT licence, see `js/vendor/peerjs-LICENSE`).

Open pages and installed apps update themselves after a release (`js/ui/update.js`), but never during a game.

`img/preview.jpg` is the picture shown when the link is shared; its tags are in `index.html`.
