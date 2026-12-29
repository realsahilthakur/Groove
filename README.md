# Groove

A personal vinyl player for a Spotify Premium account. All pages, demo clips and covers are served from `dist`. No build step or backend is required.

## Quick start

Use **Node.js 22 or newer** with npm. Extract the ZIP, open a terminal in the `Groove` folder containing `package.json`, and run the following command. The server uses built-in Node modules, so you can skip the install step.

```sh
npm start
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) and select Play. Stop the server with Ctrl+C. The demo runs without a Spotify account. Opening `index.html` directly from disk won't start the module-based player.

**Already using the hosted version?** Keep your existing Spotify redirect URI. Add `http://127.0.0.1:8000/` as an additional redirect URI on the same Spotify app. Use your existing public Client ID in this local copy. Each origin has separate browser storage.

## Listen

Select the record or Play to hear the demo. The device button switches Spotify Connect outputs once an account is linked. The plus button saves demo tracks in Playlists or adds a signed-in track to Spotify Liked Songs. Choose the gear to switch off animation or artwork theming. The player respects reduced motion by default.

## Connect Spotify

1. Open the local or hosted site in its own browser tab and click **Connect Spotify**.
2. Use the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) to create or edit a personal app. Select Web API and Web Playback SDK if prompted. Add the redirect URI displayed by Groove exactly, including the trailing slash. Save the app.
3. Enter the app's public Client ID in Groove. Keep the client secret private. Authorize on Spotify.
4. Choose a record from your recent tracks, saved albums or playlists. If another device is already active, Groove will control it. Use the output picker to transfer playback to **This browser**.
5. If browser audio is unavailable, try a supported browser with protected content enabled or open Spotify on a device and use Spotify Connect. Some devices restrict control or volume. Use **Connected** to disconnect.

The browser uses Authorization Code with PKCE, verifies state and handles token refresh. Session tokens stay in session storage. Local storage holds the public Client ID, demo history, demo saves and preferences. Spotify artwork, library items and like status stay in memory. Dynamic colours are sampled locally, with a default theme when the image can't be read. Spotify artwork is shown whole on its label.

The player loads the Spotify Web Playback SDK only after authorization. This site has no analytics or application database. The original demo recordings were generated for this player and split into nine previews with short fades. Demo artists and release titles are fictional. DM Sans is included under the license in dist/assets/OFL.txt.

## Source map

| Path | Contents |
| --- | --- |
| `dist/index.html` | Player markup and mechanical tonearm SVG |
| `dist/style.css` | Responsive layout, vinyl layers and colour themes |
| `dist/main.js` | Playback controls, library and device switching |
| `dist/spotify.js` | PKCE, token refresh, Web API and browser SDK integration |
| `dist/palette.js` | Artwork colour sampling and background transitions |
| `dist/demo.js`, `dist/icons.js` | Demo catalogue and interface icons |
| `dist/assets/` | Covers, demo audio, vinyl texture, fonts and font licence |
| `tools/serve.mjs` | Loopback development server with audio seeking |
| `tools/press.mjs` | Offline vinyl and grain texture generator |
| `test/` | Spotify fixtures, data, artwork, server and asset tests |

The files in `dist` are the editable source. Edit a file and refresh the browser. There is no bundler or generated JavaScript to rebuild.

## Checks

Run `npm test` to run all nine checks. Spotify responses are simulated, and the server tests use a temporary loopback port. No Spotify credentials are required. For a live check, sign in, play a record from your shelf, seek, and transfer playback to another active Spotify device.

Optional texture regeneration uses `npm run texture`. This command overwrites the two supplied texture files and requires the ImageMagick `convert` executable. The normal player and tests do not require ImageMagick.

## Git and hosting

This portable repository starts with one commit on `main`. It contains no deployment credentials, private hosting configuration or configured Git remote. Changes to this copy leave the existing hosted player untouched.

To push it to your own **empty private repository**, create that repository first. Replace the example URL with your Git URL and run these commands from the extracted folder.

```sh
git status
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

For a separate deployment, serve the contents of `dist/` at the root of an HTTPS origin. Leave the build command blank. Use the exact redirect URI shown in **Connect Spotify** on the new host. The player currently redirects to the origin root, so a project subpath such as `/groove/` needs a matching change in `dist/spotify.js` before deployment. If you change the local port with the `PORT` environment variable, register the corresponding URI as well.

See the [Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk) and [Web API](https://developer.spotify.com/documentation/web-api) for platform requirements.
