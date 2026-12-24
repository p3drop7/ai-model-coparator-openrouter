# AI Model Comparator — Implementation Plan

## Summary

Build a local browser application that sends one prompt to two independently selected OpenRouter models and streams both answers side by side. Each comparison is one-shot: no conversation context or browser persistence. The user can clear the displayed comparison and start again.

## Implementation changes

- **Architecture:** Use React, TypeScript, and Vite for the browser UI, plus a small TypeScript Node.js server. Keep the OpenRouter credential and SDK calls on the server. Use the official `@openrouter/sdk` package and its streaming chat API.
- **Model selection:** Provide two independent selectors backed by a curated list of ten text/chat models. Seed the list from OpenRouter's current most-used text model rankings and record the OpenRouter model IDs and readable names in one config module. Before implementation, verify every ID is currently available for text/chat completion; replace unavailable entries with the next ranked eligible model. The user may select the same model in both panels.
- **Comparison flow:** A single shared composer submits the same prompt and selected model IDs to the local server. Start both model requests concurrently. Stream each response into its own panel, with independent loading, success, and error states. A model failure must not discard the other panel's result. Disable repeat submission while the pair is running; offer a clear action that empties both panels and the input.
- **Metrics:** Show model name, request status, elapsed time from request start to completion, and total token usage when returned by OpenRouter. Show unavailable metrics as `N/A`; do not estimate token counts or cost. Keep elapsed time available even if provider usage metadata is missing.
- **Configuration and local run:** Read `OPENROUTER_API_KEY` from the server `.env`; exclude `.env` from version control and provide `.env.example` with a placeholder. Run the Vite UI and Node server locally with documented development scripts. Do not add a deployment target in v1.
- **Documentation:** Write the project README in English. It will cover prerequisites, install and run commands, `.env` setup, local URL, and the behavior/limitations of streaming and optional metrics.

## Interfaces and behavior

- The browser calls one local comparison endpoint with the prompt and the two model IDs. The server validates the required fields, starts two OpenRouter streaming requests concurrently, and relays each stream with a panel identifier so the UI can update them independently.
- Stream events carry text deltas and a terminal success or error event per panel. Include usage metadata in the terminal event when the provider supplies it. Do not retain prompts or results after clearing or reloading the page.
- Keep the layout as two side-by-side panels on wide screens and stack them on narrow screens. No accounts, database, saved sessions, prompt library, or deployment setup are part of v1.

## Verification and acceptance

- Confirm local setup works from the README with a valid OpenRouter key, and that no API key is sent to or embedded in the browser bundle.
- Verify both selected models receive the exact same prompt and begin independently; confirm streamed text appears progressively in the correct panel.
- Verify one model's provider error still allows the other response to finish, and that loading/error/completion states and elapsed time remain correct.
- Verify token usage appears when returned and displays `N/A` when absent; clearing removes the prompt and both results.
- Check desktop and narrow viewport layouts and verify the two model selectors can select the same or different models.

## Defaults

- Use React + TypeScript + Vite with a separate Node.js + TypeScript server.
- Keep comparison state in memory only for the current page; no conversation history or persistence.
- Curate ten currently popular text/chat models from OpenRouter rankings at implementation time, with exact IDs verified then because model availability and rankings change.
- Show elapsed completion time and provider-reported token counts; omit price, estimated counts, and other metadata.
- Support local development only in v1.

## References

- [OpenRouter TypeScript SDK and streaming overview](https://openrouter.ai/docs/client-sdks/overview)
- [OpenRouter model rankings](https://openrouter.ai/rankings/)
- [OpenRouter model catalog](https://openrouter.ai/models)
