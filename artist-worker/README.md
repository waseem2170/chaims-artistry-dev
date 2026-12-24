# Chaims Atelier Pro • dev

Open admin.html with an enabled owner account. Start a portrait or import a Chaims Atelier Lite draft. Links carry settings in a fragment. A reference photo gives an approximate colour match on the device. Both paths use a fresh portrait.

Render look requests consent before the first paid request per portrait. Change look sends the original portrait, selected draft or render, validated makeup settings and up to 600 characters of makeup instructions. The Worker verifies App Check, Google identity and the enabled owner document. It never reads or writes bookings. Keep OPENAI_API_KEY in the Worker secret store.

The review keeps the latest 12 AI versions plus the local draft. Session estimates include all successful responses with usage metadata, including earlier portraits. The provider enforces spending limits. Temporary throttling permits retry. A quota response stops paid actions for that session. Ending a session discards the images, notes and totals, so download first.

Deploy from artist-worker with Wrangler or paste the generated dashboard.js into the chaims-studio-dev dashboard editor. Regenerate it from the repository root with the following command.

```sh
esbuild artist-worker/worker.mjs --bundle --platform=browser --format=esm --charset=utf8 --outfile=artist-worker/dashboard.js --banner:js="/*! $(cat email-worker/node_modules/jose/LICENSE.md) */"
```

## Monthly usage

The owner-only GET /usage reads STUDIO_USAGE in D1. Initialise new databases with usage.sql and set the studio_budget row with id 1 to the project's enforced monthly limit in millionths of a US dollar. Keep this value aligned when the OpenAI project limit changes. At cutover, seed the current UTC month once from the project dashboard. Keep private billing amounts out of Git.

Successful Studio edits add their estimated price atomically. No images, prompts or user identifiers are recorded. Usage outside this Worker, price changes, discounts and missing usage metadata can cause differences from the invoice. The provider remains responsible for enforcement.

## Shared settings and finishing

A Lite share sheet requests an eight-digit number via POST /draft with App Check. Only a canonical settings string, random number and expiration are stored in the separate studio_draft table. Numbers stop working after 24 hours. Expired rows are removed on the next number request. POST /resolve requires the enabled owner. The QR and link work independently of the number service.

The face mask stays in the browser. After each edit the browser restores the scene from the original and limits excess face brightness against the selected draft or render. Explicit complexion corrections can change that brightness. Application tips use the saved editor settings locally and do not analyse rendered photos or free-text adjustments.
