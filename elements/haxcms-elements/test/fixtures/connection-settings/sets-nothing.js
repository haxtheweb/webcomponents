// stands in for a sign-in or error page answering in place of the
// connection settings script: it loads, and sets no appSettings
globalThis.__connectionSettingsFixtureLoads =
  (globalThis.__connectionSettingsFixtureLoads || 0) + 1;
