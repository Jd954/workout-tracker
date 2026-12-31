# Workout Tracker

A workout tracking PWA built with React and Preact.

## Run locally

```sh
npm ci
npm run dev
npm test
npm run build
```

## Deploy to GitHub Pages

The live site is https://jd954.github.io/workout-tracker/. GitHub Pages serves the root of the `gh-pages` branch.

After merging to `main`:

```sh
git switch main
git pull origin main
npm ci
npm test
npm run deploy
```

`npm run deploy` builds the app and pushes `dist`, including `.nojekyll`, to `gh-pages`. Merging to `main` does not publish automatically.

To deploy automatically later, copy `docs/deploy-workflow.yml.txt` to `.github/workflows/deploy.yml` using a GitHub login with the `workflow` permission, then set GitHub Pages to deploy from GitHub Actions.

## Update a shared plan

Edit or replace public/plans/jon-5-day.json, and bump its version number.
Merge that change to main, then run npm run deploy.
