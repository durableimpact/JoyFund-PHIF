# JoyFund public pages

Phase 1 covers Home, About and the Give As index. Import public.css only from the opted-in page and wrap the page in .jf. The marketing layout already owns main and the footer. Use Navbar publicUI for the fixed white header and direct locale-specific Donate action. Leave auth, protected routes, checkout and the existing footer alone.

## Foundation

Use locally hosted variable Inter (JoyInter, 100–900, OFL in public/font). The file comes from the approved interactive reference. Use .frame for the 1180px reading area with 4% gutters and .block-space for 42–84px section rhythm. Use one h1, h2 for major sections and h3 inside them. Balance short headings and use regular sentence case body copy. Keep translated text visible without hard height limits.

Use --ink on --paper, --mint or --leaf. Use white on --sea for the hero and final call to action. Reserve the strongest lime for the primary action or a key result. Rounded surfaces group related items. Keep long prose on an open background. Prefer 14px gaps for related items and 20px between independent links. Keep a clear focus outline and a 44px target where practical.

## Patterns by route

- Home pairs the existing portrait with three unchanged action destinations. At 800px and below the portrait follows the text at 82vh. Impact accepts only query values. Missing and failed values show a localized unavailable state, pending shows an ellipsis, and zero is valid. The final localized number is available to screen readers while only the visible copy animates. The six steps keep the translated number in the title. The first two descriptions are identical in both source locales pending editorial review.
- Campaign lists should reuse CampaignCard so existing detail and donation routes remain intact. Apply Material styling locally with .funds. Use grouped native details and summary for mutually exclusive FAQs. Preserve line breaks in answers. Keep essential content available without hover.
- About uses an editorial split lead, section anchors with fixed-header clearance, full-width bands and a narrower story measure. Keep the chapter links, original media and partner credits together when revising it.
- Give As is a directory. Map the existing community registry to one full-card link per category with a responsive cover, icon, name and description. Retain family and the community detail destination. Use three columns, two below 961px and one at 600px.
- Later public pages should choose the reading layout for policy or story content, the directory layout for choices and disclosures for supplemental explanations. Future auth work should use a narrow single-column form with persistent labels and visible validation. Do not apply these styles globally.

## Review checklist

Test both locales at 320, 390, 768 and 1440px. Confirm navigation and action URLs, tab order, visible focus, Enter and Space disclosure behavior, reduced motion, long amounts and absence of horizontal overflow. Mock the campaign and platform stats endpoints locally for pending, failed, zero and successful responses. Block external analytics, external images and payments in preview tests. Never commit preview numbers to application code.
