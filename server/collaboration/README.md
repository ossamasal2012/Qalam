# Optional Collaboration Backend

Qalam Document Studio operates **100% locally and offline-first** by default (IndexedDB + PWA) with zero backend requirement. Because static hosting such as GitHub Pages cannot run WebSocket servers, real-time multi-user collaboration is intentionally decoupled into this folder.

To add real-time multi-user editing in a separate hosted Node.js service:
1. Deploy a WebSocket CRDT relay (e.g., `y-websocket` with Yjs + `@tiptap/extension-collaboration`).
2. Authenticate rooms with signed tokens and enforce document ACL roles (`owner`, `editor`, `reader`).
3. Pass the WebSocket endpoint via `VITE_COLLAB_WS_URL` at build time (never hardcode secrets).
