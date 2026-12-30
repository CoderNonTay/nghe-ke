---
id: CUJ-005
schema: 1
title: Inspect Pocket, 34-Province Passport medallions, 3D artifacts, and Profile settings
actor: "Returning explorer checking offline saved stories, 34-province stamp progress, and switching map visual styles or themes"
goal: "Browse unlocked stories offline, spin a 34-province 3D medallion and artifact, and customize theme or antique map style with clear explanations"
criticality: high
entry_point: "Tab 4 ('Tui Ky Uc') and Tab 5 ('Ho So') on apps/mobile and /demo"
preconditions:
  - "App is running with PocketScreen and ProfileScreen accessible from the 5-tab bottom navigation"
  - "At least one story is unlocked or available in the local cache/sandbox for offline Pocket inspection"
steps:
  - n: 1
    action: "Open Tab 4 ('Tui Ky Uc') and switch across the 4 segments: 'Da mo khoa', 'Ho chieu 34 tinh', 'Hien vat 3D', and 'Tram Nhiem Vu'"
    expect: "Each segment updates without overlapping layouts or Phase 1B currency labels, showing 34 provinces grouped into 15 Bac, 11 Trung, and 8 Nam and 12 Phase 1A cultural artifacts"
  - n: 2
    action: "Tap a province cell in 'Ho chieu 34 tinh' to open the 3D Medallion modal, then close it and open a 3D artifact in 'Hien vat 3D'"
    expect: "Both modals render upright Vietnamese typography and 3D/fallback inspection controls with an explicit Close button (>= 44pt) and zero .webp artwork"
  - n: 3
    action: "Switch to Tab 5 ('Ho So'), tap the '?' help button beside a setting row, and change the theme or antique map style ('Khac Go Co', 'Thuy Mac Am U', 'Bich Hoa Pha Hop')"
    expect: "The '?' help card explains what the setting changes in plain Vietnamese, and selecting a theme or antique map style updates the active selection and persists across tab switches"
  - n: 4
    action: "Return to Tab 1 ('Ban Do') and open Tab 2 ('Bang Tin') using the 5-tab bar"
    expect: "Tab labels remain consistently named ('Ban Do', 'Bang Tin', 'Ke Chuyen', 'Tui Ky Uc', 'Ho So'), the map reflects the newly chosen theme/style, and no runtime error occurs"
success_criteria:
  - "Switching between Giấy Dó (day) and Đêm Phố Cổ (night) preserves >= 4.5:1 text contrast on all cards, tabs, and settings controls"
  - "Unlocked stories in 'Da mo khoa' remain readable when the device or session is offline"
---

# CUJ-005 — Inspect Pocket, 34-Province Passport medallions, 3D artifacts, and Profile settings

## Narrative

Retention beyond the first story depends on collection pride (34-province medallions, 12 cultural artifacts, Journey Notebook) and personal comfort (Giấy Dó vs Đêm Phố Cổ theme and 3 antique map styles). If the Profile tab crashes on LAN preview URLs, if settings lack clear guidance, or if 3D medallions render rotated or unreadable text, returning explorers lose trust in the app.

## Out of scope

- Full account deletion confirmation and 24-month compliance archiving flow.
- Map-based 1,000+ place search and story unlocking (covered by CUJ-001 and CUJ-002).
