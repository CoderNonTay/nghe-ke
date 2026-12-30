---
id: CUJ-002
schema: 1
title: Read a 20% hook preview and unlock the full story via Wax Seal ritual
actor: "Signed-in explorer with at least 20 Dom Lua or standing inside a story unlock radius who wants to read the rest of a locked story"
goal: "Read the 20% hook excerpt, complete the 950ms Wax Seal hold gesture safely, and read the full unlocked story body without exposing raw coordinates or Phase 1B currency"
criticality: critical
entry_point: "Story pin or nearby card on Map tab leading to PreviewSheet and /story/[id] (or ChronicleReaderStage on /demo)"
preconditions:
  - "App is running in API or staging sandbox session with at least one LOCKED published story visible on the Map or Feed"
  - "User account is signed in with at least 20 Dom Lua available for remote unlock (or mock/real GPS fix inside the story radius)"
  - "Story body beyond the 20% hook preview is not rendered in the screen or DOM prior to unlock"
steps:
  - n: 1
    action: "Tap a locked story card from the Map bottom sheet or Feed list"
    expect: "PreviewSheet (or ChronicleReaderStage) opens showing the story title, blurred place label, unlock radius, 20% hook excerpt fading into a mist overlay, and only Phase 1A unlock options (GPS 0d and Dom Lua)"
  - n: 2
    action: "Open the full reader view and press the Wax Seal hold button briefly for less than 300ms, then release early"
    expect: "The bronze progress ring retreats smoothly, the story remains locked, and the user's Dom Lua balance stays unchanged"
  - n: 3
    action: "Press and hold the Wax Seal button continuously for at least 950ms (or tap once when Reduce Motion is enabled)"
    expect: "The seal completes its 360-degree charge, triggers the unlock action, and replaces the mist overlay with the full story paragraphs in place"
  - n: 4
    action: "Scroll to the bottom of the unlocked story"
    expect: "Reference sources (for historical origin), three geometric reaction controls, two-tier comments including the spoiler discussion zone, and NextStoryBreadcrumbs compass clues appear"
success_criteria:
  - "The user's Dom Lua balance decrements by at most 20 once (or remains unchanged for GPS 0d unlock) even if the control is pressed rapidly"
  - "The unlocked story persists as UNLOCKED when reopening the story or checking PocketScreen"
---

# CUJ-002 — Read a 20% hook preview and unlock the full story via Wax Seal ritual

## Narrative

The Zeigarnik cliffhanger at the 20% mark followed by the Wax Seal ritual is Nghe Ke's signature emotional and security boundary. If the 80% full body leaks before unlock, if early release accidentally spends Dom Lua, or if repeated presses double-charge the wallet, both narrative trust and ledger integrity (`wallet_apply`) break.

## Out of scope

- Streaming server audio or switching narrator accents inside the reader (covered by CUJ-003).
- Printing a 9:16 postcard or verifying 34-province passport stamps (covered by CUJ-005).
- Phase 1B monetization flows such as Xu Vang, VIP Pass, or rewarded ads.
