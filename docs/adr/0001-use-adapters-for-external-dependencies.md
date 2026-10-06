# 1. Use Adapters for External Dependencies

Date: 2026-10-06

## Status

Accepted

## Context

Our core business logic (e.g., Match Scoring, Auto Apply algorithms) requires interactions with external third-party services, primarily the Google GenAI (Gemini) API. 

Initially, these external API clients were directly imported, instantiated, and called within utility functions (like `score.js`) and Express controllers (like `applicationController.js`). 
This approach resulted in:
1. **Shallow Modules:** The utility functions mixed pure domain logic (calculating overlap of skills) with infrastructure concerns (HTTP latency, API keys, parsing markdown from LLM outputs).
2. **Testing Friction:** It was impossible to test the core scoring logic without mocking the external module directly, breaking the isolation of tests and requiring deep mocking setups.
3. **Lack of Locality:** If the GenAI API changed, both utilities and controllers would need updates, spreading infrastructure changes across the application.

## Decision

We will use the **Ports & Adapters** (Hexagonal Architecture) pattern for all external dependencies. 

- We will define clear, domain-specific interfaces (e.g., a function `(resumeText, jobDescription) => Promise<{score, rationale}>`) that our core logic depends on.
- External API calls will be extracted into dedicated adapter modules located in the `server/adapters/` directory (e.g., `server/adapters/geminiScorer.js`).
- These adapters will be injected into our domain logic (utilities or controllers) at runtime, rather than being imported directly into the core domain modules.

## Consequences

- **Positive:** Core business logic becomes significantly easier to test, as we can easily pass in mock adapter functions.
- **Positive:** Changes to third-party APIs (like a Gemini SDK upgrade) are localized strictly to the `adapters/` directory.
- **Negative:** Slightly more boilerplate is required to wire dependencies together at the application entry points (e.g., injecting the adapter inside the controller before calling the utility).
