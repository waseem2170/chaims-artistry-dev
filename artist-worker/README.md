# Chaims Atelier Pro • dev

Open admin.html with an enabled owner account. Start a portrait or import a Chaims Atelier Lite draft. Links carry settings in a fragment. A reference photo gives an approximate colour match on the device. Both paths use a fresh portrait.

Render look requests consent before the first paid request per portrait. Change look sends the original portrait, selected draft or render and up to 600 characters of makeup instructions. The Worker verifies App Check, Google identity and the enabled owner document. It never reads or writes bookings. Keep OPENAI_API_KEY in the Worker secret store.

The review keeps the latest 12 AI versions plus the local draft. Session estimates include all successful responses with usage metadata, including earlier portraits. The provider enforces spending limits. Temporary throttling permits retry. A quota response stops paid actions for that session. Ending a session discards the images, notes and totals, so download first.

Deploy from artist-worker with Wrangler or paste the generated dashboard.js into the chaims-studio-dev dashboard editor. Regenerate it from the repository root with the following command.

```sh
esbuild artist-worker/worker.mjs --bundle --platform=browser --format=esm --charset=utf8 --outfile=artist-worker/dashboard.js --banner:js="/*! $(cat email-worker/node_modules/jose/LICENSE.md) */"
```
