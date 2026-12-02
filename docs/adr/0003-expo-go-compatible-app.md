# The shipped app stays Expo Go compatible

The brief says reviewers must be able to clone the repo and run the app on a simulator, and it accepts Expo Go. So the shipped app uses only modules bundled in Expo Go: no custom native modules, no config plugins that need a prebuild, and no dev-build-only libraries. Capabilities that would be better as native code are swappable adapters behind the core's ports (ADR-0001). Examples are MMKV storage, a native JSON worker and OS background fetch. They can arrive later with a dev build without touching the core.

## Consequences

Off-thread decoding, storage and background sync must each have an Expo Go-compatible default adapter. Some of those defaults are weaker than the native option, and the README says so.
