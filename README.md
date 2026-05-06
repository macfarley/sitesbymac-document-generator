# SitesByMac Document Generator

A zero-dependency, browser-native toolkit for producing professional, print-ready PDF documents and HTML5 banner ads. Open any document template in a browser and click **Save as PDF**. Run the banner packager to produce an ad-network-ready zip. No headless Chrome, no build tools, no server required.

---

## How It Works

The document pipeline: **JSON data + HTML template → `generate.js` → self-contained HTML → browser Print → PDF.**

| Decision | Why |
|---|---|
| `@page { margin: 0 }` | Full bleed — CSS controls all margins via `.sbm-page` padding |
| `print-color-adjust: exact` | Forces browser to render background colors |
| `min-height: 0` on print | Lets multi-page docs flow naturally past 11in |
| No font size below 10pt | Minimum readable size on a hard copy |
| CSS inlined by default | Output must be self-contained — sharable from Downloads, email, etc. |

---

## Templates

| Template | Data file pattern | Use |
|---|---|---|
| `resume-ats-1page.html` | `resume-ats-*-data.json` | 1-page ATS resume, single column, 10pt floor |
| `resume-federal.html` | `resume-federal-*-data.json` | 2-page federal/technical resume, full projects section |
| `resume-two-col.html` | `resume-data.json` | Stylized 2-column resume for interview hard copies |
| `resume-mac-ops.html` | `resume-mac-ops-data.json` | SitesByMac letterhead single-page operations resume |
| `resume-cs-lead.html` | `resume-helpspot-cs-data.json` | Customer service / team lead single-page resume |
| `resume-ops-1page.html` | `resume-verified-credentials-data.json` | Generic ops/admin single-page resume |
| `resume-tech-support.html` | `resume-helpdesk-data.json` | Technical support single-page resume |
| `cover-letter-personal.html` | `cover-letter-*-data.json` | Personal cover letter on SitesByMac letterhead |
| `letterhead-letter.html` | `letter-data.json` | Formal business letter on SitesByMac letterhead |
| `proposal.html` | `proposal-data.json` | Client proposal with pricing table |
| `final-delivery-receipt.html` | `receipt-data.json` | Project closure and client acceptance |
| `service-contract.html` | _(print-fillable, no data)_ | Web dev service agreement |
| `email-basic.html` | `email-basic-data.json` | Plain branded email template |
| `email-newsletter.html` | — | Newsletter email layout |
| `email-pizza.html` | — | Promo email layout |
| `banner-ad-300x250.html` | `banner-concert-warrant-data.json` | IAB 300×250 animated HTML5 banner ad |

---

## Directory Layout

```
sitesbymac-document-generator/
├── css/
│   ├── sbm-document.css              # Core stylesheet — all document styles
│   └── email-safe.css                # Email-safe CSS (inline-friendly)
├── templates/                        # HTML templates with {{token}} placeholders
├── examples/                         # JSON data files (personal/client files gitignored)
├── assets/
│   ├── axlotl.png                    # McAxl mascot logo (full size)
│   ├── axlotl-small.png              # McAxl mascot logo (compact)
│   ├── signature.png                 # Pre-filled signature image (optional)
│   ├── Warrant-tourPoster.jpg        # Concert promo — portfolio asset
│   ├── FireHouse.webp                # Concert promo — portfolio asset
│   ├── fraze-crowd.jpg               # Fraze Pavilion crowd — portfolio asset
│   └── Mac-McCoy-Resume-*.pdf        # Published resume PDF (intentionally committed)
├── scripts/
│   ├── generate.js                   # CLI: injects data, inlines CSS/images, writes HTML
│   └── package-banner.js             # CLI: generates banner + packages zip for ad networks
├── output/                           # .gitignored (portfolio outputs are force-tracked)
│   ├── resume-atkins-web-dev.html    # Portfolio: web dev resume
│   └── warrant-concert-300x250/      # Portfolio: 300×250 concert banner package
├── LICENSE
├── package.json
└── README.md
```

---

## Quick Start

### Generate a document

```bash
node scripts/generate.js <template> <data-json> [output-html]
```

CSS and local images are inlined automatically — the output is a fully self-contained HTML file. Open in any browser → **Save as PDF**.

**Flags:**

| Flag | Effect |
|---|---|
| `--no-inline-css` | Keeps `<link>` tags as-is. Use during template development for live CSS reloads. |
| `--inject-css=<path>` | Injects an additional CSS file before `</head>`. |

### npm Scripts

```bash
# Documents
npm run example:letter
npm run example:proposal
npm run example:receipt

# Banner ads
npm run banner:warrant-concert          # Full package (zip)
npm run banner:warrant-concert:preview  # Quick HTML preview
```

### Static fill-in (no tooling)

For `service-contract.html` and other print-fillable templates:
1. Open the file directly in a browser.
2. Type into the blank fields on screen, or print and hand-write.
3. Click **Save as PDF**.

---

## Template Syntax

```
{{KEY}}                   scalar value from the JSON root
{{#each ARRAY}}           loop over a top-level array
  {{PROP}}                  property on each item
  {{#each NESTED}}          nested loop (any depth)
  {{/each}}
{{/each}}
{{#if KEY}}...{{/if}}     render block only when KEY is truthy and non-empty
```

Unrecognised keys render as empty string — safe to leave tokens in place while drafting.

---

## Banner Ad System

### Package a banner

```bash
node scripts/package-banner.js <template> <data-json> <banner-name> [--no-inline-images]
```

**Output:**
- `output/<banner-name>/index.html` — generated banner HTML
- `output/<banner-name>.zip` — zipped package for ad network upload

**Flags:**

| Flag | Effect |
|---|---|
| _(default)_ | Images are base64-inlined → single self-contained HTML |
| `--no-inline-images` | Images stay as file references; `assets/` folder is copied into the zip |

**Size note:** Most ad networks enforce a **150 KB** total bundle weight. For production delivery, set image tokens to CDN URLs — the generator skips inlining external URLs and the HTML stays small.

### Banner template tokens (`banner-ad-300x250.html`)

| Token | Description |
|---|---|
| `headlineAct` | Primary act name (large headline, Scene 1) |
| `supportingAct1` / `supportingAct2` | Supporting acts (Scene 2 overlay text) |
| `venueName` | Venue display name |
| `eventDate` / `eventTime` | Event date and time |
| `ctaText` | CTA button label |
| `ticketUrl` | Click-through destination URL |
| `colorPrimary` | Gradient / glow color (hex) |
| `colorSecondary` | Headline text color (hex) |
| `colorAccent` | CTA button and accent rule color (hex) |
| `imgHeadline` | Headline act image → Scene 1 full-width |
| `imgSupporting` | Supporting act image → Scene 2 full-width |
| `imgVenue` | Venue crowd photo → Scene 3 background |

### Animation structure

| Scene | Timing | Content |
|---|---|---|
| Scene 1 | 0–4s | `imgHeadline` + headline act name |
| Scene 2 | 4–8s | `imgSupporting` + "Also Featuring" overlay |
| Scene 3 | 8–12s | `imgVenue` background (darkened) + event details + CTA |

`@media (prefers-reduced-motion)` disables all animation and shows a static fallback. A JS safety net covers sandboxed ad iframes where CSS media queries may not apply.

---

## 1-Page Resume: Content Ceiling

At **10pt minimum font / 1.33 line-height / 0.45in margins** on US Letter:

- **Usable body height:** ~7.7in ≈ **41 text lines**
- **Header block:** ~3 lines (name 16pt + tagline + contact row)
- **4 section labels + dividers:** ~5 lines total
- **Remaining for content:** ~33 lines

Approximate line budget per section:

| Section | Max lines | Notes |
|---|---|---|
| Summary | 3 | ~220 chars. One tight paragraph. |
| Skills | 4–5 | Merge thin categories. Each group ≈ 1.5 lines. |
| Experience headers | 1 per job | Title, org, location, dates all on one line. |
| Bullets | 1–1.5 per bullet | 90 char soft wrap limit. 10–12 bullets total. |
| Education | 1–2 per entry | Degree + dates on one line, detail on second. |

**JSON data size is not the meaningful limit** — line wraps are. A single 200-char bullet wraps to 2–3 lines and costs more space than three tight bullets. Keep bullets under 120 characters.

---

## Print Gotchas

- **Background colors disappearing:** `print-color-adjust: exact` is missing. It is set globally in `sbm-document.css` — if your template uses a separate stylesheet, add it there too.
- **Browser date/title printing at top/bottom:** the CSS link is broken (relative path not resolving). Always use the default inline mode.
- **Save as PDF button visible in PDF:** same cause — `@media print { display: none }` only works if the stylesheet loaded.
- **2 sheets when targeting 1 page:** don't reduce font below 10pt. Instead: shorten the summary, merge skill groups, collapse old experience to one line, cut low-signal bullets.

---

## Data File Conventions

- **Personal resume data** (`resume-*-data.json`) — gitignored. Contains real contact info.
- **Personal cover letter data** (`cover-letter-*-data.json`) — gitignored. Contains real contact info.
- **Client data** — name with client slug, e.g. `smith-proposal-data.json`. Caught by gitignore pattern `examples/client-*`.
- **Generic examples** (`resume-data.json`, `letter-data.json`, etc.) — safe to commit, contain placeholder data.
- **Published PDF** (`assets/Mac-McCoy-Resume-*.pdf`) — intentionally committed for employer discoverability.
- **Portfolio outputs** (`output/resume-atkins-web-dev.html`, `output/warrant-concert-300x250/`) — force-tracked with `git add -f` as finished public deliverables.

---

## Template Reference

### `cover-letter-personal.html`
Personal cover letter on SitesByMac letterhead with the McAxl logo-badge "illuminated initial" effect. Addressee block, subject line, freeform body paragraphs, and a signature block with optional inline signature image.

### `resume-ats-1page.html`
Single-column ATS-optimized resume. 10pt minimum font, 1.33 line-height. Designed to fit one US Letter page at maximum content density. Tokens: name, tagline, contact, summary, skills array, jobs array (with bullets), education array.

### `resume-federal.html`
Two-page federal/technical resume. Includes a full projects section with technology stacks. Wider margins and larger font than ATS variant — designed for human reviewers, not parsers.

### `resume-two-col.html`
Two-column layout with a full-width colored banner header. Left sidebar for skill tag groups; main column for summary, experience, and education. Best for interview hard copies.

### `resume-mac-ops.html`
Single-page operations resume on SitesByMac letterhead. Features the logo-badge letterhead and a contact/skills strip. Good for ops, admin, and generalist roles.

### `resume-cs-lead.html`
Single-page customer service / team lead resume. Clean layout with emphasis on metrics and people management bullets.

### `resume-ops-1page.html`
Generic single-page ops/admin resume. Minimal branding, ATS-friendly formatting.

### `resume-tech-support.html`
Single-page technical support resume. Emphasizes troubleshooting and system skills.

### `letterhead-letter.html`
Formal business letter on SitesByMac letterhead. Addressee block, re: subject line, body paragraphs, and signature. Good for professional correspondence.

### `proposal.html`
Full client proposal with letterhead, executive summary highlight box, freeform sections, a deliverables checklist, and a pricing table. Clone `<section>` blocks as needed.

### `service-contract.html`
Print-fillable web development service agreement. Blank fields (`.sbm-field`) show a placeholder on screen and an underline on print. Includes 9 standard clauses.

### `final-delivery-receipt.html`
Project closure document. Fully data-driven. Includes:
- **Project Details** — client name, org, URL, delivery date, investment, payment method
- **Delivered Items** — checklist, extensible via `additionalDeliverables` array
- **Admin Login Credentials** — styled callout block with a security notice
- **Client Acceptance Statement** — highlighted acceptance box
- **Two-column signatures** — client (blank, hand-sign) and SitesByMac (pre-filled image + date)

### `email-basic.html`
Plain branded email template. Email-safe CSS (all inline-compatible). Use `css/email-safe.css` for additional email-safe utility classes.

### `banner-ad-300x250.html`
IAB standard 300×250 Medium Rectangle banner ad. See [Banner Ad System](#banner-ad-system) above for full token and animation documentation.

---

## Theming

Override CSS custom properties to re-brand for any client:

```css
:root {
  --accent:       #1e3a5f;  /* Primary brand color */
  --accent-dark:  #122540;  /* Hover / dark variant */
  --accent-light: #f0f4f8;  /* Tint backgrounds */
  --border:       #a8bcd4;  /* Rule & border color */
}
```

Put overrides in a `<style>` block in the template `<head>` or in a separate per-client CSS file linked after `sbm-document.css`.

---

## CSS Class Reference

| Class | Purpose |
|---|---|
| `.sbm-page` | Root page wrapper (max 8.5in, 11in min-height screen) |
| `.sbm-print-fab` | Floating Save as PDF button |
| `.sbm-header-wrap` | Letterhead strip with logo-badge positioning context |
| `.sbm-logo-badge` | Absolute-positioned logo bleed above header banner |
| `.sbm-letterhead` | Letterhead strip with logo + contact |
| `.sbm-doc-header` | Colored banner header (resume variant) |
| `.sbm-body` | Two-column flex wrapper |
| `.sbm-sidebar` | Narrow left column (28%) |
| `.sbm-main` | Wide right column |
| `.sbm-section-label` | Small ALL-CAPS label with rule |
| `.sbm-section-heading` | Larger heading with rule (proposals/letters) |
| `.sbm-tag-list` / `.sbm-tag` | Skill chip list |
| `.sbm-job` | Experience entry block |
| `.sbm-badge` | Inline pill badge (awards, highlights) |
| `.sbm-highlight-box` | Callout box with left accent border |
| `.sbm-deliverable-list` / `.sbm-deliverable-item` | Checkmark list |
| `.sbm-table` | Pricing / spec table |
| `.sbm-field` | Inline fillable blank (short fields) |
| `.sbm-field-wide` | Full-width fillable blank |
| `.sbm-sig-block` | Signature row (underline + label) |
| `.sbm-sig-two-col` | Two-column flex wrapper for side-by-side signature blocks |
| `.sbm-sig-party` | One column within `.sbm-sig-two-col` |
| `.sbm-sig-image-wrap` | Cropping wrapper for a pre-filled signature image |
| `.sbm-sig-img` | The signature `<img>` inside the wrap |
| `.sbm-sig-date-value` | Pre-filled typed date sitting above the date rule |
| `.sbm-footer` | Document footer strip |

---

## License

[CC BY-NC 4.0](LICENSE) — free to use and adapt for personal and non-commercial purposes. Attribution required.

Built by [SitesByMac.dev](https://sitesbymac.dev)
