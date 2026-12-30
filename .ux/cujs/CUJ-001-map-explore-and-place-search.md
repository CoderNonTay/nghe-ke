---
id: CUJ-001
schema: 1
title: Explore the antique Vietnam map and search among 1,000+ places
actor: "Curious Vietnamese reader opening Nghe Ke in Hanoi or another province to discover nearby folklore landmarks and stories across 34 provinces"
goal: "Locate a famous place or province across 1,000+ landmarks, inspect its 2D vector vignette on the map, and open a story preview without losing sovereignty labels or map legibility"
criticality: critical
entry_point: "/ (Map tab on apps/mobile) and /demo (Chronicle Map on apps/web)"
preconditions:
  - "App is launched on the Map tab (or /demo on web) with the antique Vietnam cartography, 34 provinces, and 1,000+ famous places catalog loaded"
  - "User has dismissed any first-run onboarding overlay if shown, leaving the map canvas and search bar interactive"
  - "Location permission may be granted or denied; default Hanoi city focus or current latestFix is active without crashing"
steps:
  - n: 1
    action: "Inspect the initial Map view before scrolling or opening any modal"
    expect: "The antique map occupies at least 72% of the mobile viewport above the collapsed bottom sheet, displaying the top search pill, category filter chips, and right-side map controls"
  - n: 2
    action: "Tap the map search bar while the query is empty"
    expect: "A quick-suggestion dropdown opens in-flow showing curated famous landmarks including Hoang Sa and Truong Sa without obscuring the search input"
  - n: 3
    action: "Type an unaccented Vietnamese landmark query such as 'chua mot cot' or 'hoang sa' into the search box"
    expect: "Matching results from the 1,000+ places catalog appear immediately with province metadata from the 34 provinces and zero occurrences of '63 tinh' or 'quan/huyen'"
  - n: 4
    action: "Select a matching landmark result from the search dropdown"
    expect: "The dropdown closes, the map camera animates to the landmark coordinates, and its 2D vector SVG vignette is visible on the map canvas"
  - n: 5
    action: "Tap the 'VN' overview button to zoom out to national scale"
    expect: "All 34 provinces fit in view alongside clear, upright labels for 'Quan dao Hoang Sa (Viet Nam)' and 'Quan dao Truong Sa (Viet Nam)' in the East Sea"
success_criteria:
  - "Searching any landmark across all 34 provinces flies the camera to valid Vietnam coordinates and surfaces nearby story pins in the bottom sheet"
  - "Returning to city zoom keeps street views unobstructed with zero floating sovereignty banners overlapping dense city streets"
---

# CUJ-001 — Explore the antique Vietnam map and search among 1,000+ places

## Narrative

The antique Vietnam map and 1,000+ place search are the primary 3-second entry hook for Nghe Ke. If place search fails on unaccented Vietnamese text, if 2D SVG vignettes stall rendering across 1,000+ entries, or if Hoang Sa and Truong Sa sovereignty labels disappear or clutter street zoom, users abandon exploration before discovering their first story.

## Out of scope

- Opening the 20% story preview sheet and performing the Wax Seal unlock ritual (covered by CUJ-002).
- Playing server-streamed story narration or switching regional narrator voices (covered by CUJ-003).
- Toggling map art styles in settings or inspecting 34-province passport medallions (covered by CUJ-005).
