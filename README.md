# Keno

A just-for-fun Keno game (play credits only) that installs on an iPad home screen as a web app.

## Files
- `index.html`, `style.css`, `app.js`: the game
- `manifest.json`, `icons/`: home-screen name and icon
- `sw.js`: offline support

## Preview locally
```
python -m http.server 8123
```
Then open http://localhost:8123. (The offline worker is turned off on localhost, so edits show up when you refresh.)

## Publish with GitHub Pages
1. Create a free account at github.com.
2. Click **+ → New repository**, name it `keno`, choose **Public**, and click **Create repository**.
3. Click **uploading an existing file**, drag in everything in this folder **except `.claude`**, then click **Commit changes**.
4. Go to **Settings → Pages**. Under "Branch" choose `main` and `/ (root)`, then **Save**.
5. Wait about a minute. The site is live at `https://YOUR-USERNAME.github.io/keno/`.

## Install on the iPad
Open the URL in **Safari** (not Chrome), tap **Share → Add to Home Screen → Add**.

## Updating later
From this folder, run:
```
powershell -ExecutionPolicy Bypass -File .\publish.ps1 "What changed"
```
This bumps the cache version in `sw.js`, commits and pushes. On the iPad, the update shows up after the app has been opened and closed once or twice.

Credits and settings are saved on the iPad itself. Deleting the home-screen icon erases them.
