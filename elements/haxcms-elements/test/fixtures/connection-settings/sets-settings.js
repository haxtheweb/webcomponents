// a connection settings script as a backend sends it
globalThis.__connectionSettingsFixtureLoads =
  (globalThis.__connectionSettingsFixtureLoads || 0) + 1;
globalThis.appSettings = {
  login: "/system/api/v1/login",
  logout: "/system/api/v1/logout",
};
