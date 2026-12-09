// SEED CLI snippets (ui/select.tsx) read process.env.NODE_ENV for development-only warnings.
// Vite replaces that expression in both dev and build, so the browser code only needs its type, not Node's globals.
declare const process: { env: { NODE_ENV?: string } }
