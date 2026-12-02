# A Shared Event Link is an app-scheme link to an Event details route, keyed by Event id

A **Shared Event Link** opens an Expo Router Event details route addressed only by the **Event** id. It is built with `Linking.createURL`: the app scheme (`timeleft://events/<id>`) in builds, and an `exp://…/--/events/<id>` link in Expo Go. Members share it through the native share sheet, with a short text naming the Event Type, date and City. The link carries no other Event data, so it never goes stale. The details screen always reads the current **Event Catalog**.

When the id isn't in the catalog, the screen shows a loading state and forces one revalidation. If the id is still missing, it shows "This event is no longer available" with a way to browse. That also covers Events dropped as **Data Quality Issues**, and Events removed by the server. A link opens its Event whatever its **Event Status**.

## Considered Options

- **https universal links or App Links**: these open in a browser for people without the app, but they need a domain we control with association files, and Expo Go cannot claim them. They are out of scope; the route shape stays the same, so they can be added later.
- **Encoding Event fields in the link**: it would show something offline, but it shows stale availability and invites tampering.

## Consequences

Event ids are the public contract of every link ever shared. That is why duplicate ids resolve to the first record (ADR-0006), and why ids must never be re-indexed or synthesized.
