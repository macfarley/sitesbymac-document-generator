# SitesByMac Document Generator

A zero-dependency, browser-native toolkit for producing professional, print-ready PDF documents. Open any template in a browser → click **Save as PDF**. No headless Chrome, no build tools, no server required.

---

## How It Works

The core insight: `@page { margin: 0 }` hands full bleed control to CSS. The `.sbm-page` wrapper replicates a US Letter sheet on screen with padding, then a compact `@media print` block scales everything ~20–25% smaller for clean print output. A floating **Save as PDF** button calls `window.print()`, which triggers the browser's built-in PDF export dialog.

Three design decisions make it work:

| Decision | Reason |
|---|---|
| `@page margin: 0` | Full bleed — CSS controls all margins |
| `min-height: 0` on print | Lets multi-page docs flow naturally |
| Font size reduction in `@media print` | 10pt looks right on screen, 7.8pt prints cleanly on letter paper |

---

## Directory Layout

```
sitesbymac-document-generator/
├── css/
│   └── sbm-document.css        # Core stylesheet — all styles live here
├── templates/
│   ├── resume-two-col.html     # Two-column resume (banner header)
│   ├── letterhead-letter.html  # Business letter on SitesByMac letterhead
│   ├── proposal.html           # Client proposal with pricing table
│   ├── service-contract.html   # Web dev service agreement (print-fillable)
│   └── final-delivery-receipt.html  # Project closure & client acceptance
├── assets/
│   └── axlotl.png              # McAxl mascot logo
├── examples/
│   ├── resume-data.json        # Sample data for resume template
│   ├── letter-data.json        # Sample data for letter template
│   └── proposal-data.json      # Sample data for proposal template
├── scripts/
│   └── generate.js             # Optional: CLI data-injection tool
├── output/                     # .gitignored — generated files go here
├── package.json
└── README.md
```

---

## Quick Start

### Option A — Static fill-in (no tooling)

1. Open any template in your browser directly from the filesystem.
2. For `service-contract.html` and `final-delivery-receipt.html`, the blank fields are ready to type into on screen — or print and hand-write.
3. Click **Save as PDF** → browser PDF dialog → **Save**.

### Option B — Data injection via CLI

```bash
node scripts/generate.js templates/resume-two-col.html examples/resume-data.json output/resume.html
node scripts/generate.js templates/proposal.html examples/proposal-data.json output/proposal.html --inline-css
```

The `--inline-css` flag embeds the stylesheet as a `<style>` block for a fully self-contained HTML file.

---

## Template Reference

### `resume-two-col.html`
Two-column layout with a full-width colored banner header. Left sidebar for skill tag groups; main column for summary, experience, and education.

### `letterhead-letter.html`
SitesByMac letterhead (logo + wordmark) with addressee block, subject line, body paragraphs, and signature. Good for cover letters, client communications, formal correspondence.

### `proposal.html`
Full proposal with letterhead, executive summary highlight box, freeform sections, a deliverables checklist, and a pricing table. Clone the `<section>` blocks as needed.

### `service-contract.html`
Print-fillable web development service agreement. Blank fields (`.sbm-field`) show a placeholder hint on screen and a plain underline on print — fill in on screen before printing, or hand-write on the printed copy. Includes 9 standard clauses.

### `final-delivery-receipt.html`
Project closure document. Contains a highlighted client acceptance statement:
> *"I have submitted final payment and I am satisfied with the SitesByMac.dev service. The work product meets or exceeds my expectations for a bespoke custom website. I consider the contract fulfilled on the date below."*

Includes a deliverables checklist and three signature/date pairs.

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
| `.sbm-page` | Root page wrapper (max 8.5in, 11in min-height) |
| `.sbm-print-fab` | Floating Save as PDF button |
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
| `.sbm-sig-block` | Signature row (two-up: line + date) |
| `.sbm-footer` | Document footer strip |

---

## Generator Script — Template Syntax

```
{{KEY}}                   scalar from data JSON
{{#each KEY}}...{{/each}} loop over data[KEY] array
{{PROP}}                  property on each array item (inside loop)
```

Unrecognised keys render as empty string — safe to leave template tokens in place during drafting.

---

## License

MIT — use freely, attribution appreciated.

Built by [SitesByMac.dev](https://sitesbymac.dev)
