# Visual regression tests are required for UI and token changes

Design tokens and the typography mapping (ADR-0010) are expected to change after delivery, as when the real spec lands or a font is swapped. Every UI component and screen state therefore has visual regression snapshots with committed baselines, so a token change shows up as a reviewable image diff. That covers loading, empty, error, Full and Cancelled states. The tool must work with Expo, NativeWind and the Expo Go constraint (ADR-0003). It is chosen separately and will be recorded in a follow-up ADR.
