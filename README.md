# Thunderbird Radio

A lightweight audio playlist shared through a public link. Listeners have playback and sharing controls. Track management and app changes happen in the GitHub repository and require repository write access.

Repository: [MKE-JOE/Thunderbird-Radio](https://github.com/MKE-JOE/Thunderbird-Radio). Expected Pages address: [Thunderbird Radio](https://mke-joe.github.io/Thunderbird-Radio/).

## Owner access

The public website has no upload form, playlist editor, admin page, or write API. It contains no GitHub credentials. Keep repository write access limited to yourself if you want to be the only person who can change the published tracks or app. Public visitors can read the source and propose changes; they cannot publish those changes without repository write access.

A visitor can change playback or modify a copy in their own browser. That never changes your repository or the site served to other listeners. Published audio is publicly accessible and can be downloaded by anyone with the link.

## Search visibility

The listener page requests exclusion from search results using static `robots`, `googlebot`, and `bingbot` metadata (`noindex`, `nofollow`, and preview restrictions). These are voluntary crawler instructions, not access control; they cannot hide the public GitHub repository or guarantee removal from every search engine. Open Graph tags remain available for shared-link previews.

Do not block the listener page in `robots.txt`: crawlers need to fetch it to read `noindex`. On this GitHub Pages project URL, robots.txt would need to live at `https://mke-joe.github.io/robots.txt`, outside this project's published subdirectory. A file at `/Thunderbird-Radio/robots.txt` would not control crawling. See [Google's noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing).

## Add or remove tracks

1. Add your audio files to `dist/audio/` in this repository. Remove a file from that folder to remove its track. Delete the three demo WAV files when you are ready to replace them.
2. Commit the change to `main`.
3. The **Publish Thunderbird Radio** workflow discovers audio files, rebuilds the playlist, runs checks, and publishes the site.

Names like `01 Artist - Track Title.mp3` supply artist and title automatically. The build preserves existing playlist order and metadata, removes missing local tracks, and appends new files by filename. Edit `dist/playlist.json` to change the playlist name, description, curator, track order, or metadata.

MP3 is the safest format across iPhone and Android. Public HTTPS audio URLs are also supported in `playlist.json`; those servers should support HTTP byte ranges for seeking. No audio uploads happen through the listener webpage.

## Enable free GitHub Pages hosting

In the repository, open **Settings → Pages → Build and deployment → Source → GitHub Actions**. Run **Publish Thunderbird Radio** from the Actions tab or push a change to `main`. Share the URL shown by the successful deployment.

GitHub Pages is free for public repositories. Published sites have a **1 GB** size limit and a **soft 100 GB/month** bandwidth limit. Keep repository files below **100 MiB** each. GitHub's browser uploader has a lower per-file limit; use Git for larger files. Git LFS cannot serve files through GitHub Pages. A large audio library or audience will need separate audio storage.

References: [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [large files](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github), [Git LFS limitations](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-git-large-file-storage).

## Local preview and checks

Requires Node 20 or newer. No dependency installation is needed.

```sh
npm start
```

Open http://127.0.0.1:4173. The preview server only accepts GET and HEAD requests, and supports audio byte ranges.

```sh
npm run build
npm test
```

Checks cover audio URL validation, playlist defaults, filenames, shuffle integrity, the absence of public editing controls, rejection of write requests, and audio seeking.

## Player features

- Play/pause, previous/next, mute, volume, seeking, shuffle, and repeat.
- The repeat button cycles through **Off → Repeat playlist → Repeat track (1)**. Next and Previous still change tracks in either repeat mode.
- Touch-friendly layouts, keyboard focus, screen-reader labels, and reduced motion.
- Space toggles playback; left/right arrows seek 10 seconds outside interactive controls.
- Lock-screen controls through the Media Session API where available.
- The record spins clockwise while playing and pauses in place. Native lock-screen artwork uses the eagle image; the webpage cannot animate the phone's native lock screen.
- iPhone/iPad use device volume buttons; mute remains in the player.
- Each listener plays independently. This is on-demand streaming, not a synchronized live broadcast.

The three 24-second instrumental demos were synthesized specifically for this project with no external samples. Regenerate them with `python3 scripts/make-demo.py`. Publish audio you have permission to share.
