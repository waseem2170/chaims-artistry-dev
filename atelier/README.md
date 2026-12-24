# Chaims Atelier Lite

From the repository root run `python3 -m http.server 8795 --bind 127.0.0.1` and open http://127.0.0.1:8795/?bookingDemo=1 for the booking preview. Use HTTPS on a phone. No build or API key. Publish the listed paths together to main of waseem2170/chaims-artistry-dev for GitHub Pages. No production changes or database migration.

## Changed files

- index.html
- atelier/showcase.js and atelier/featured/*.webp (six featured looks and their original sample portrait)
- atelier/launch.js
- atelier/looks.js
- atelier/photo.js
- atelier/paint.js
- atelier/pigment.js
- atelier/preview.js
- atelier/studio.js
- atelier/inspiration.js
- atelier/studio.html
- atelier/studio.css
- atelier/LICENSE.txt
- atelier/README.md
- atelier/face.task
- atelier/vendor/vision_bundle.mjs
- atelier/vendor/wasm/vision_wasm_internal.js
- atelier/vendor/wasm/vision_wasm_internal.wasm
- atelier/vendor/wasm/vision_wasm_nosimd_internal.js
- atelier/vendor/wasm/vision_wasm_nosimd_internal.wasm

## Customisation

The Looks intensity slider opens at 50% for every preset. The baseStrength field sets the original pigment strength at that midpoint. The upper half boosts colour and depth, with separate limits on ink, gloss and skin. Each preset starts with a skin-matched foundation and its own coverage value. Face → Foundation lets visitors choose a relative shade and set intensity, including zero to remove just the foundation.

The homepage loads launch.js. The studio frame loads only on entry. Add a row to looks in looks.js and optionally set the inner lid and crease colours by name in palettes. Follow the keys array in order. Colours use six-digit hex. Numeric amounts are percentages except lift, a cheek offset in hundredths of the eye span scaled by 1.2. Optional item 19 is a local portfolio thumbnail path relative to atelier. Omit it for previews computed on the actual portrait. Booking service follows the entry button independently of the preset. Use accents to vary lash shape (open, wispy or flared), softer lip edges (blur), cheek placement (apple or sun), lid wash and glitter. The recent list sets the order for new releases and leads the main strip. Set design in accents to choose how the shadows blend on the lid (petal, halo, wing, smudge, cut crease, spotlight, smoke or ombré). Omitting design keeps the classic gradient. The New, Soft, Colour, Gloss and Glam views overlap. Find your look opens when the first portrait is ready and uses locally rendered face crops. Glitter density is independent of the shimmer finish. Adjust default liner and lash settings in preset(). The face landmarks and complexion layers are in paint.js. The eye, lash, brow and lip layers in pigment.js use the unedited portrait for brightness, texture and edge softness. Extend studio.js controls and booking notes when adding products.

Drag across the photo to compare. The divider shows the original on the left. The download icon offers the current look or a comparison. The share icon opens the device share sheet where file sharing is available. Match a look automatically estimates the first portrait’s lip, cheek and eyelid colours and liner contrast locally. It cannot reproduce exact products or placement. Use Undo to revert. Reset look restores the selected preset. Book Now sets person one and adds editable notes. Attach a downloaded photo separately using the existing booking uploader if desired.

## Dependencies and privacy

Self-hosted @mediapipe/tasks-vision 0.10.22-rc.20250304 from npm, unmodified runtime and SIMD / non-SIMD variants, Apache 2.0 (LICENSE.txt). Google [Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker) [float16 bundle v1](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task). Confirm separate model redistribution and commercial terms before production. Existing CHAIMS illustrative sample grid. Existing typography via Google Fonts. No additional subscription or inference fees within hosting allowances. First use downloads about 13 MB before compression.

Selfies, library photos and reference photos are checked for MIME type and file size (up to 100 MB each), decoded locally, checked for dimensions (up to 52 megapixels), resized to at most 1440 pixels (references 720) and processed in memory. The dimension check follows browser decoding so huge compressed files can still stress memory. The studio does not write photos to browser storage. Minimizing retains the iframe for reopening. The bin clears the portrait, inspiration photos and edits and returns to the start screen. Photo privacy → Clear photos & close removes the iframe. Native sharing and downloads are user initiated. Downloaded files remain on the device. Only text crosses the origin-checked message handler for booking. Existing booking privacy rules apply to submitted notes and manually attached images. The frame shares the site origin, so keep parent scripts trusted.

## Checks and limitations

Run `node --test atelier-pigment.test.mjs` to check the raw colour layers with synthetic landmarks. Use the sample portraits to check the final browser rendering, including liner, lashes and before/after comparison.

Local Chrome emulation tested hero launch, real sample detection and painting, Guest and Bridal, split comparison, lip editing, undo and redo, JPEG comparison download and demo booking notes with Bridal €60. No POST observed in this run. Checked layout at 320, 360, 375, 390, 393, 414 and 430 pixels, landscape 844, tablet 768 and desktop 1366. Existing Node tests passed 47/47. Minor follow-up tweaks to small-screen sizing, divider taps and preserving edited notes received syntax checks only.

Before production test both service entries, back and clear, manual uploads and inspiration, native sharing and camera permissions, HEIC, touch gestures and screen readers on physical phones, including Safari and in-app browsers. Test diverse consented portraits across complexions, expressions, lighting, resolutions and angles. No claim of professional shade matching. Landmark masks can miss occlusions and fine boundaries. Low-end devices may pause during initial CPU inference. Future work should prioritise a larger portrait test set, occlusion segmentation and off-main-thread processing.

Lite creates QR codes locally with qrcode-generator 1.4.4. Pro reads them on-device with jsQR 1.4.0. The modules in vendor/qr.mjs and vendor/scan.mjs are minified ESM builds of the respective npm packages. Only validated draft settings are accepted. Camera access ends on scan, cancel, navigation or page hide.
