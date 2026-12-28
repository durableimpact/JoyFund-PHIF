# JoyFund public design — Phase 1A

The reference pages are Home, About, and Give As in English and French. This layer is scoped to `.jf-phase1a`; it does not change the operational dashboards or checkout. Shared public header/footer and locale links preserve existing destinations. The earlier prototype stylesheet remains in place for routes not yet redesigned.

## Foundations

- Inter variable (local SIL OFL font, Latin and Latin Extended). No runtime font request to a third-party host.
- Paper `#f8f7f1`, ink `#18352f`, deep green `#0c4d41`, donation action `#08664f`, teal `#168f87`, soft mint `#edf6ef`, peach `#f4cdab`, border `#d7e0d8`.
- Responsive 1200px container, fluid page gutter, consistent section space, flat surfaces; organic image masking and selective layers, no decorative card walls.
- Primary/secondary links, semantic headings and lists, visible keyboard focus, reduced motion, localizable controls.
- Cards are reserved for distinct campaigns or community choices. No cover images are requested in the community listing; the detail pages retain the existing responsive WebP covers.

## Component samples / review surface

Reference files: `components/public-design/Layout.tsx` and `app/public-design.css`.

| Pattern | Reference | Intent |
|---|---|---|
| PublicPage, Container, Section, SectionHeading | Home, all sections | Single top navigation and main landmark, skip link and consistent content width |
| EditorialSplit, EditorialImage, SectionNav | About | Long-form accessible anchors, imagery, reading-width paragraphs, flat metrics |
| ActionLink, CallToAction | Home and About | Localized destinations and primary/secondary actions |
| Accordion | Home | Existing shadcn/Base UI primitive |
| CommunityGrid / CommunityCard | Give As | Six choices, optimized existing WebP icons, explicit clickable action |
| CampaignCard | Home | Existing campaign data and progress, preserved links |

Use these three routes as the live component showcase; do not add an internal style-guide route to the public site. Future private flows can reuse semantics and tokens with their own workspace presentation; use a stepper only for a true sequential task, not for editorial content.

## Review before expanding

Check `/en` and `/fr`, `/en/about` and `/fr/about`, and `/en/give-as` and `/fr/give-as` at phone, tablet and desktop widths. Preserve all original text, images, section IDs, business rules, and CTA destinations. Real payments, signed-in provider integrations, and operational dashboards are excluded from this phase. Use synthetic data for previews and keep production credentials and telemetry out of test sessions.
