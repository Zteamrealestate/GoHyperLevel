# English interface audit

The Z. Real Estate Team deployment was reviewed across all 63 sidebar sections and 191 successfully opened inner/detail tabs, including every Settings tab and the five contact-detail tabs. Proper names, geographic names, customer messages, notes, answers, custom fields and customized wording are retained.

The audit identified raw German tab labels in Attribution, Surveys and the Profit Calculator; generated contact sources and activity summaries; automatic channel contact names; Trash dependency summaries; the stock team-chat topic; and default push, chat, telephone and SEPA template text.

## Changes

- Route generated contact activity through an English frame dictionary on creation and when reading legacy activities in an English API view. Captured names and user text remain unchanged.
- Display English source labels on contacts, dashboards and attribution. Keep canonical stored sources and their filter/automation values; the contact editor preserves the raw value on an unchanged source.
- Translate stock defaults only on an exact match, preserving merge fields and customized messages.
- Translate raw inner-tab labels through their existing catalogs and guard direct tab arrays with a regression check.
- Retain support for the previously deployed Header and Image form fields.

## Validation

Production build and type checking pass. The catalog audit has no findings. Fifty-nine focused tests cover language handling, historical contact activities, canonical source preservation, forms, push defaults, voice defaults, SEPA templates and undo UI behavior. Live verification follows deployment.
