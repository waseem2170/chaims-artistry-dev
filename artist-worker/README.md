# CHAIMS Artist Studio • dev

Open admin.html → AI Studio and select an approved appointment. Dev uses the shared Firebase project. Use a test appointment for verification. A recognised Atelier recipe from the booking (or previously saved Studio look) opens in the editor.

Atelier edits run locally. Render look asks for client permission on the first paid request per portrait. Use Atelier only skips generation. Subsequent explicit renders for that portrait reuse consent. The review opens on the latest matching render and lets you compare the original, Atelier and the AI versions. Change look sends up to 600 characters of makeup adjustments with the original and the selected image (Atelier draft or finished AI render). Earlier booking notes are never sent. Change look stays available for local drafts even when the Worker does not support adjustments or no renders remain. In those cases Render changes is disabled. Download the chosen AI JPEG before ending the session. Portraits, AI images and adjustments are cleared from Studio on exit.

## Usage estimates

For each successful edit with a complete usage breakdown, the Worker estimates standard USD cost using the [Flare rates](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare). It stores integer millionths of a dollar in the corresponding booking field studioCostMicros1, studioCostMicros2 or studioCostMicros3. These fields, like studioUses, are on the booking and readable by its client under current rules. Studio displays them only in admin. The total covers approved appointments loaded by admin. Missing prices are identified separately. Estimates exclude discounts, tax and any other account charges. Check OpenAI billing for actual spend.

## Enable optional AI previews

Deploy one new Worker called **chaims-studio-dev** on the existing waseem-malik1999.workers.dev account. Leave the mail and calendar Workers unchanged. From the repository root with Node 24 and Cloudflare access, run

    npm install --prefix email-worker --ignore-scripts --no-package-lock
    npx wrangler deploy --config artist-worker/wrangler.toml
    npx wrangler secret put OPENAI_API_KEY --config artist-worker/wrangler.toml

Enter an API key for a funded OpenAI project with image edit access at the private prompt. Never put it in a browser script or source file. To deploy via the dashboard instead, use the bundled ES module produced by

    npx esbuild artist-worker/worker.mjs --bundle --platform=browser --format=esm --charset=utf8 --outfile=../chaims-studio-dev-worker.js

Use the contents as the entire Worker, then add OPENAI_API_KEY as a Secret under Settings → Variables and Secrets. If the assigned hostname differs, update the service URL in assets/artist.js before use.

From the dev site the readiness check tests key presence and reports support for adjustments. Under an approved test appointment, review the notice, then use a consented test portrait to verify image generation. The first call costs money. Studio sends two re-encoded JPEGs, with the CHAIMS prompt, optional makeup adjustments and no booking details, to OpenAI through Cloudflare. The Worker checks App Check, Firebase identity, owner access and booking status. Keep the existing fresh-admin rules for owners and booking updates. It conditionally reserves a slot before each edit, up to three per booking. It attempts to return the slot after an upstream failure if the booking hasn't changed. Closing the page after submission can still consume a slot. End session clears browser-held portraits and previews. OpenAI's own retention policy applies.

Run local checks with Node 24 after installing the dependency above.

    node --test artist-recipe.test.mjs artist-worker/worker.test.mjs
