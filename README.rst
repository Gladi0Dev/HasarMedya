HasarMedya
==========

HasarMedya is a modular web platform for entertainment and education, built
for the Kalıcı Hasar voice acting team. It is the software part of a bachelor
thesis at Vilnius University Šiauliai Academy and is still in development.

What it contains
----------------

- **Signature site:** the team's works, crew and services.
- **Academy:** courses, lessons, quizzes and instructor applications.
- **Forum:** topics and replies, with moderation and a personal-data check.
- **Level system:** points for learning and taking part.
- **Recording check:** measures a voice recording inside the browser.
- **E.V.A:** the site's assistant.
- **Games:** a game wizard and trivia.

Built with React, TypeScript, Vite and Supabase.

The interface framework
-----------------------

The interface uses KAEL, our fork of Arwes. We removed its fixed Node and
React versions, replaced the required animation library with an exchangeable
engine, and removed ``eval`` so that it runs under a strict content security
policy.

Try it
------

Needs Node 20.19 or newer. The demo keeps all data in the browser::

    cd site
    npm install
    npx vite --mode demo

Credits
-------

- `Arwes <https://github.com/arwes/arwes>`_ by Romel Perez and contributors,
  MIT licence. The packages in ``site/vendor/kael`` are modified versions of
  Arwes; the original licence is in ``site/vendor/kael/LICENSE``.
- Other third-party components are listed in ``site/LICENSE``.
