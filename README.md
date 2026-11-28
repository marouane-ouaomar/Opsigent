# Opsigent — Every Shift Connected. Nothing Lost.

**Opsigent** is an AI-powered operational continuity platform for teams working in shifts. It helps organizations carry important context from one shift to the next, so incidents, actions, and outstanding work don't get lost.

**Explore the live app:** [opsigent.web.app](https://opsigent.web.app/)

## The problem

In shift-based operations, important information can fall between teams. Incidents go unresolved, tasks are forgotten, and the next shift may not have the context it needs. Fragmented handovers can lead to repeated problems, communication gaps, and operational inefficiencies.

## Our solution

Opsigent turns everyday handover notes into structured, actionable information. Workers can record what happened, what they did, what still needs attention, and what the next shift should know. Supervisors get a shared view of ongoing operations and can follow issues across shifts.

Instead of treating every shift as a separate working period, Opsigent creates a continuous flow of operational knowledge.

### What teams can do

- **Create structured handovers:** Turn free-form notes into summaries, incidents, actions taken, unresolved items, and instructions for the next shift.
- **Keep work moving:** Track incidents and tasks across shifts, with records connected to their organization and team.
- **Review before saving:** Workers can inspect and edit AI-extracted information before confirming a handover.
- **Find patterns across shifts:** Supervisors can request cloud-generated insights into recurring issues and unresolved work, with links back to the source handovers.

## Why hybrid AI?

Operational intelligence should remain useful when connectivity is limited, while giving people control over sensitive workplace information.

For individual handovers, Opsigent can use on-device Gemini Nano when the browser and device support it. If local inference isn't available, it can use cloud inference only when the user's preference and the organization's policy allow it. The app shows whether a result came from on-device or cloud inference.

Broader insights across multiple confirmed handovers use cloud AI and require a manager to request the analysis. AI-generated information is a starting point for human review, not a substitute for it.

## Designed for shift work

Opsigent is a responsive Progressive Web App. When a connection is unavailable, workers can create and confirm handover drafts on the device; queued records can sync when connectivity returns. If a local change conflicts with a server record, the app surfaces the conflict rather than silently overwriting the server version.

## Built with

- **React, TypeScript, and Vite** for the web application
- **Firebase Authentication** for user access
- **Cloud Firestore** for shared operational records
- **Firebase AI Logic** for on-device and cloud AI inference
- **Firebase App Check** and Firestore security rules for application and data protection
- **Firebase Remote Config** for runtime AI settings
- **IndexedDB** for local handover drafts and the sync queue

## Challenges and learnings

Building a genuinely hybrid AI experience meant accounting for device compatibility, local model availability, cloud fallback, structured responses, and offline data synchronization—not just connecting an app to a cloud model.

We also designed around the fact that AI can make mistakes. Extracted information stays editable, workers confirm it before it becomes an official handover, and supervisors can trace generated insights back to their source records.

## Our vision

We want Opsigent to become an operational continuity layer for organizations in manufacturing, logistics, warehousing, field services, and other shift-based industries.

**Every shift should build on the previous one, not start from scratch.**

## License

Opsigent is licensed under the [Apache License 2.0](LICENSE).
