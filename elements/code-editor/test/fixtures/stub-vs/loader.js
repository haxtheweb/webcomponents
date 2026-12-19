// A stand-in for monaco's loader.js in tests: loading it fires onload
// without fetching the real library.
globalThis.__monacoStubLoaded = true;
