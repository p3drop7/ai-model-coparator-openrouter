# Model Bench

A local side-by-side workspace for comparing two AI models with the same prompt. Model requests stream independently through OpenRouter.

## Requirements

- Node.js 18.18 or newer
- An [OpenRouter API key](https://openrouter.ai/keys)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and add your key:

   ```dotenv
   OPENROUTER_API_KEY=your_key_here
   ```

3. Start the app:

   ```bash
   npm run dev
   ```

4. Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

The Vite development server hosts the UI and proxies `/api` requests to the local Node server on port 3001. The OpenRouter key is only read by that server and is not included in the browser bundle.

## Using the comparison workspace

Choose a model for each panel, enter one prompt, and select **Compare responses**. Each model starts at the same time and streams into its own panel. You can choose the same model for both sides. Use **Clear comparison** to remove the current prompt and responses.

The app does not save prompts or responses in a database or browser storage. Reloading the page clears the current comparison. Each comparison is one prompt per model, with no follow-up conversation context.

## Response metrics

- **Response time** is measured by the local server from the start of each model request until its stream ends.
- **Tokens** shows provider-reported total token usage when available. It displays `N/A` when the provider does not send usage metadata. Token counts are not estimated.
- Each panel reports its own loading, completed, or error state. A failure from one model does not prevent the other panel from completing.

## Formatted answers

Model answers render Markdown, including headings, emphasis, links, lists, tables, blockquotes, and fenced code blocks. LaTeX-style inline and display math is rendered with KaTeX. Raw HTML in model output is not enabled.

## Build

```bash
npm run build
```

To run the compiled server, keep `.env` in the project root and run `npm start`. The built UI can be served separately from `dist/`; the `npm run dev` workflow is the supported local development setup.

## Model list

The ten curated model IDs are maintained in `shared/models.ts`. OpenRouter model IDs and availability can change; update this list when a selected ID is no longer available. The list is limited to text output models.
