# Gyaan Shorts

A prototype for making YouTube Shorts about business stories and learning topics, in English and Hindi.

Pick a category, start from a topic, a web link or your own script, edit each scene, then export a 1080×1920 MP4 with a title and description.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 in Chrome or Edge. Run the tests with `npm test`.

## AI generation

Set `GEMINI_API_KEY` (see `.env.example`) to enable web research, script writing, voiceover and images. Web research and images need billing enabled on the Gemini project.

Without a key the app runs in sample mode, with ready-made narrated scripts and support for your own script, voice and images.

AI routes only answer a signed-in person. That works locally and on a private or team Grok Build deployment. On other hosts, such as your own Vercel project, they stay switched off until you add sign-in in `lib/server.mjs`.

## How it works

- `lib/categories.mjs`: categories and the writing rules for each
- `lib/gemini.mjs`: all Gemini API calls
- `lib/render.mjs`, `lib/audio.mjs`, `lib/export.mjs`: drawing, sound mixing and MP4 encoding, all in the browser
- `lib/store.mjs`: projects saved in the browser's IndexedDB

Caption timing is spread across each scene's audio by word length. Background music is generated in the browser. Sample narration in `public/voice` was made with the Kokoro text-to-speech model.
