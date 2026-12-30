# GitHub Pages

The main site is the Cloudflare Worker at
<https://code-visualizer.harsitkupadhya.workers.dev/>. GitHub Pages is a backup copy
with the same features; its canonical link and link previews point to the main site.

This project is a Vite app, so GitHub Pages needs to publish the built `dist`
directory, not the repository root.

## One-Time Repository Setting

In the GitHub repository, go to **Settings -> Pages** and set **Source** to
**GitHub Actions**.

Do not use **Deploy from a branch** for the repository root. That publishes the
source files directly and usually shows a blank screen for Vite apps.

## Deployment Flow

The `.github/workflows/pages.yml` workflow runs on every push to `main`:

1. Installs dependencies.
2. Runs typecheck, lint, and tests.
3. Builds with `GITHUB_PAGES=true`, which sets Vite's base path to
   `/code_visualizer/` and writes `404.html` as a copy of `index.html`.
4. Runs the production smoke check, including the 404 fallback and the landing
   JavaScript budget.
5. Uploads and deploys `dist` to GitHub Pages.

The project Pages URL is:

```text
https://harsit14.github.io/code_visualizer/
```

## Routing

Client routes follow the base path: the landing page is `/code_visualizer/` and
the dashboard is `/code_visualizer/app`. GitHub Pages answers unknown paths with
`404.html`, which is the app itself, so reloading the dashboard or opening a share
link (`/code_visualizer/app#cv=…`) works. Share links are built from the current
URL and keep the base path.

## Differences From The Main Site

The app has no backend, so everything works here too. Two things differ:

- Saved work belongs to one address. Workspaces, history and drafts saved on the
  main site do not appear here; move them with **Library → Export library** and
  **Import library**.
- GitHub Pages cannot send the cross-origin isolation headers, so a Python run that
  times out restarts the runtime instead of being interrupted.

## If The Page Is Blank

- Confirm **Settings -> Pages -> Source** is set to **GitHub Actions**.
- Open the repository **Actions** tab and check the latest **GitHub Pages** run.
- Hard-refresh the live page after the workflow succeeds.
- In the browser Network tab, asset URLs should start with
  `/code_visualizer/assets/`, not `/assets/`.
