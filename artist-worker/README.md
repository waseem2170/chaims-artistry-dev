# CHAIMS Artist Studio • dev

Open admin.html → Studio. Choose an approved booking or practise locally. The public Atelier's Book Now action saves the makeup recipe in the editable booking note. If no recognised recipe remains, the artist can select a look manually. A saved consultation takes priority over that original note. Studio saves one look and up to 600 characters of artist notes per appointment. These fields are on the booking, so they are readable by its client under the existing Firestore rules. Dev uses the shared Firebase project. Use a test appointment for verification.

## Enable optional AI previews

Deploy one new Worker called **chaims-studio-dev** on the existing waseem-malik1999.workers.dev account. Leave the mail and calendar Workers unchanged. From the repository root with Node 24 and Cloudflare access, run

    npm install --prefix email-worker --ignore-scripts --no-package-lock
    npx wrangler deploy --config artist-worker/wrangler.toml
    npx wrangler secret put OPENAI_API_KEY --config artist-worker/wrangler.toml

Enter an API key for a funded OpenAI project with image edit access at the private prompt. Never put it in a browser script or source file. To deploy via the dashboard instead, use the bundled ES module produced by

    npx esbuild artist-worker/worker.mjs --bundle --platform=browser --format=esm --outfile=../chaims-studio-dev-worker.js

Use the contents as the entire Worker, then add OPENAI_API_KEY as a Secret under Settings → Variables and Secrets. If the assigned hostname differs, update the service URL in assets/artist.js before use.

From the dev site the readiness check tests key presence only. Under an approved test appointment, review the notice, then use a consented test portrait to verify image generation. The first call costs money. Studio sends two re-encoded JPEGs, with a fixed prompt and no booking details, to OpenAI through Cloudflare. The Worker checks App Check, Firebase identity, owner access and booking status. Keep the existing fresh-admin rules for owners and booking updates. It conditionally reserves a slot before each edit, up to three per booking. It attempts to return the slot after an upstream failure if the booking hasn't changed. Closing the page after submission can still consume a slot. End session clears browser-held portraits and previews. OpenAI's own retention policy applies.

Run local checks with Node 24 after installing the dependency above.

    node --test artist-recipe.test.mjs artist-worker/worker.test.mjs
