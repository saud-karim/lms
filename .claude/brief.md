# Shared brief for «حصّة» redesign proposals (series c3)

Product: «حصّة», a SaaS LMS + business tool for Egyptian ثانوية عامة teachers (and their students and parents). All UI copy in Egyptian Arabic, RTL. Real-feeling data: teacher أ/ أحمد سامي، كيمياء 3 ث، 2,740 طالب، إيراد نوفمبر 212,400 ج، سناتر: المعادي، مدينة نصر، الدقي، حلوان + أونلاين. Student: مريم خالد. Parent: خالد (children مريم 3 ث، عمر 1 ث). Today: الأربع 25 نوفمبر، live class «الألكينات» 7م, 42 students haven't done homework.

The client has rejected 8 previous designs: generic blue SaaS dashboards, a chalkboard theme, a calm teal workspace, a dark navy bento studio, and a royal-blue/saffron colour-block design (twice). They want: much more beautiful, DIFFERENT, creative, modern, professional, real product quality, great UX, works on phone and desktop, deliberate fonts/colours, and LOTS of attention to animation and motion. Do not reuse those looks. Avoid: royal blue + yellow blocks, navy bento, cream+terracotta, black + acid green, identical rounded cards with grey shadows, decorative gradients, purple.

## Required screens (interactive prototype, one file, vanilla JS)
1. Login with «جرّب كـ» مدرس / طالب / ولي أمر (buttons must carry data-role="teacher|student|parent").
2. Teacher: dashboard; courses list → course detail (chapters, lessons, add-lesson sheet, publish); students (search, filters, table on desktop / list on phone, student detail sheet); live (schedule a Google Meet class → meeting screen with REC timer, participants, chat → end → recording processing → «ضيفه للكورس»); exams (list + simple builder with question bank + results); money (revenue, collected vs pending, transactions, record payment).
3. Student: home (continue watching, next exam, homework, rank); lesson player (placeholder video stage, lessons list, notes, attempts left); take an MCQ exam with timer → result.
4. Parent: weekly report for a child with child switcher, pay dues.
Every visible button does something (navigate, sheet, toast). Role switch + logout from an account menu. Ctrl+K search is a plus.

## Motion is a first-class deliverable
Design a motion system, not scattered effects: a signature page-load sequence, page-to-page transitions (View Transitions API with fallback), shared-element feel where possible (a card growing into its detail page), spring physics on sheets/toasts, micro-interactions that confirm actions (send → done state, publish → celebration), numbers counting, charts drawing, hover states on pointer devices only, scroll-linked effects (header condensing, parallax or reveal) used with restraint. Everything off under prefers-reduced-motion. Keep 60fps: animate transform/opacity only.

## Hard technical rules (published as a claude.ai Artifact AND opened locally)
- File must start with `<!doctype html>` then `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<title>…</title>`, `<meta name="claude:viewport-fit-sides" content="cover">`. No <html>/<head>/<body> tags.
- External scripts only from unpkg.com / cdnjs.cloudflare.com / cdn.jsdelivr.net/npm with exact versions (lucide icons: https://unpkg.com/lucide@0.344.0/dist/umd/lucide.min.js). Stylesheets only from Google Fonts. Everything else inline. Plain CSS with custom properties (no Tailwind).
- `[hidden]{display:none!important}` at the top of the CSS. Colour tokens on :root, dark mode via `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){…}}` and `:root[data-theme="dark"]{…}`, theme toggle, explicit body background.
- RTL: set document.documentElement.dir='rtl' and lang='ar'. Phone gutters max(16px, env(safe-area-inset-left/right)). No horizontal page scroll at 360px. Desktop layout for ≥1024px, phone layout <768px (bottom tab bar), tablet in between.
- Buttons outside forms must work: never block clicks with `el.type==="submit"` unless `el.form` exists.
- No alert/confirm/prompt, no downloads; localStorage only inside try/catch.
- Accessibility: :focus-visible rings, labels/aria-labels, text contrast ≥4.5:1 (3:1 ≥24px), 44px touch targets on phone, Esc closes sheets, focus trapped in sheets.
- Size ≤ 200KB.
- Verify before finishing: extract the <script> to a temp file in your scratchpad and run `node --check`; grep that every data-act value has a handler. Do NOT use the browser tools (other agents share the browser); the lead will review visually.

Final reply: 6–10 lines — tokens (hex + fonts), the motion system, the signature element, screens done, anything not done.

## Override for series d (reference styles)
For the d-series files, the style direction in your prompt is chosen by the client from real reference products and OVERRIDES the "do not reuse those looks" list above. Capture the *quality bar and feel* of the reference (spacing, type rhythm, materials, motion), but never copy logos, product names, icons sets or exact layouts of those products — the product is «حصّة». The client's taste: wants it to look like an expensive, real, polished product; dislikes gimmicky themes. Keep the screen scope a bit tighter so quality stays high: login (3 roles), teacher dashboard, courses + course detail, students + student sheet, live (schedule → meeting with REC → recording → add to course), money; student home + lesson player + MCQ exam; parent report + pay. Size ≤ 180KB. Use `const`/`let` names that do not clash with window globals (never `top`, `parent`, `name`, `status`, `close`, `open`, `print`, `length`, `origin`, `event`, `history`, `location`, `screen`, `scroll`, `find`, `stop`, `focus`, `self`). Use Latin digits (1,234) everywhere, never Arabic-Indic.
