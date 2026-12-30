---
id: CUJ-004
schema: 1
title: Compose a 3-step story and pass Tier-1 hard-rule validation
actor: "Phone-verified contributor wanting to publish a 250-to-2,500-word local story anchored to a blurred residential zone or public landmark"
goal: "Complete the 3-step story composer, resolve any Tier-1 PII or defamation warning inline, and submit the draft cleanly for moderation"
criticality: high
entry_point: "Tab 3 ('Ke Chuyen' / compose tab) on apps/mobile and /demo"
preconditions:
  - "User is signed in with phone verification and 16+ age confirmation completed (or running in staging sandbox mode)"
  - "User has submitted fewer than 3 stories today and has cleared or started a fresh composer draft"
steps:
  - n: 1
    action: "Complete Step 1 by choosing one of the 34 provinces, entering ward/commune and place label, selecting Fuzzy Zone (300-500m) or Public Landmark, and advancing to Step 2"
    expect: "Step 1 validates the province against the 34-province list with zero 'quan/huyen' prompts and advances cleanly to Step 2"
  - n: 2
    action: "In Step 2, select 'Tu lieu / Su kien co that' (REAL_HISTORICAL), leave the reference source note blank, and attempt to advance; then fill in a valid source citation (>= 5 characters) and advance"
    expect: "Advancing without a source citation is blocked with a clear inline Vietnamese message, and filling the citation unlocks Step 3"
  - n: 3
    action: "In Step 3, enter a valid title and a 250+ word story body that includes a mock phone number (such as '0912345678'), then inspect the Tier-1 validation output or tap Submit"
    expect: "Tier-1 hard-rule validation flags the phone number inline on the composer screen with actionable guidance and keeps the submit action blocked without losing the user's draft"
  - n: 4
    action: "Remove the phone number so the body passes Tier-1 rules within 250-2,500 words and tap Submit"
    expect: "The story submits successfully, displays the pending-moderation confirmation ('Dang cho duyet - thuong trong 24 gio'), and clears the active local draft"
success_criteria:
  - "No draft containing raw phone numbers, citizen IDs, license plates, or targeted street-address defamation passes client Tier-1 validation"
  - "Opening the keyboard during Step 3 keeps word count feedback and the primary Next/Submit button reachable above the keyboard"
---

# CUJ-004 — Compose a 3-step story and pass Tier-1 hard-rule validation

## Narrative

User-generated local stories fuel Nghe Ke's map density across all 34 provinces, but personal phone numbers or defamatory home addresses create legal and store-compliance risks. If the 3-step composer loses drafts, allows un-cited historical claims, or fails to catch Tier-1 PII inline before submission, contributors abandon writing or expose sensitive personal data.

## Out of scope

- Phone OTP verification flow for unverified users prior to entering the composer.
- Backend AI moderation worker scoring and Admin queue approval workflows.
