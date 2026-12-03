/** Keep the existing npm run dev entry point serving the bundled application. */
await import("./build.js");
process.argv[2]="dist";
await import("./server.js");
