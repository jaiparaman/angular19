// Polyfills for SQL.js in browser environment
// @ts-ignore
(global as any).global = globalThis;

// Mock Node.js modules that SQL.js might try to access
// @ts-ignore
(global as any).process = { env: {} };
// @ts-ignore
(global as any).Buffer = (global as any).Buffer || {};
