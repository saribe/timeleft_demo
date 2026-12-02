# The cached catalog lives in files on React Native, not in AsyncStorage

The cache store port (ADR-0001) has one adapter per platform. Each stores the raw body and a small sidecar holding the validators and timestamps (ADR-0008):

| Platform | Adapter |
|---|---|
| React Native | `expo-file-system`: the body as a file, plus a JSON sidecar |
| Browsers | the Cache API, or IndexedDB |
| Node and Deno | the filesystem |
| Tests | in memory |

## Considered Options

- **AsyncStorage**: rejected for the body. Android's SQLite-backed store has tight per-entry and total size limits, and the body is already 426 KB and grows with the number of cities.
- **`expo-sqlite`**: works in Expo Go, but stores a single blob plus sidecar with more machinery than a file needs.
- **MMKV**: needs a dev build (ADR-0003).
