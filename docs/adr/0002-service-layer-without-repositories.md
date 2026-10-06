# 2. Service Layer Without Repositories

Date: 2026-10-06

## Status

Accepted

## Context

Our application contains complex business logic that orchestrates multiple models (e.g., the Auto Apply loop, which needs to fetch Users, Resumes, available Jobs, score them, and create Applications). 

Previously, this orchestration logic lived entirely within Express HTTP controllers (e.g., `applicationController.js`). This led to:
1. **Lack of Locality:** Controllers mixed HTTP request/response lifecycles (parsing `req.body`, returning `res.json`) with core domain workflows.
2. **Poor Leverage:** Workflows like "Auto Apply" could only be triggered via an HTTP request, making it impossible to easily invoke them from a background Cron job or CLI script without mocking HTTP requests.
3. **Shallow Modules:** The controller interface was too wide and intimately tied to the implementation details.

When designing the extraction of this logic, we had to decide how deeply to decouple the new modules from our infrastructure (MongoDB/Mongoose).

## Decision

1. **Introduce a Service Layer:** Complex orchestration logic will be extracted into deep modules within the `server/services/` directory (e.g., `autoApplyService.js`). These services will expose pure JavaScript functions (e.g., `executeAutoApply(userId)`) completely independent of the Express framework.
2. **Direct Mongoose Usage (No Repositories):** Inside the `services/` layer, we will import and use Mongoose models directly. We explicitly reject introducing a Repository layer (e.g., `UserRepository`, `JobRepository`) for database access.

## Consequences

- **Positive:** We gain the leverage to call business workflows from anywhere (HTTP, Cron, WebSockets) with a clean, decoupled interface.
- **Positive:** By avoiding the Repository pattern, we prevent over-engineering and boilerplate for this MVP. Mongoose is already an abstraction over MongoDB.
- **Negative:** If we ever switch away from MongoDB/Mongoose, the `services/` layer will require significant rewriting. We accept this trade-off as highly unlikely for the lifespan of this project.
- **Negative:** Testing `services/` requires mocking Mongoose models or using an in-memory database (like `mongodb-memory-server`), rather than simply passing a mock database adapter.
