#!/usr/bin/env node
/**
 * SitesByMac Document Generator
 * ================================
 * Injects JSON data into an HTML template using a minimal
 * template engine (no external dependencies).
 *
 * Usage:
 *   node scripts/generate.js <template> <data-json> [output-html]
 *
 * Options:
 *   --no-inline-css  Keep <link> stylesheet tags instead of inlining.
 *                   By default CSS is always inlined so the output file
 *                   is fully self-contained and works opened from any location.
 *
 * Examples:
 *   node scripts/generate.js templates/resume-ats-1page.html examples/resume-ats-analytics-data.json output/resume-ats-analytics.html
 *   node scripts/generate.js templates/letterhead-letter.html examples/letter-data.json output/letter.html
 *   node scripts/generate.js templates/proposal.html examples/proposal-data.json output/proposal.html --no-inline-css
 *   node scripts/generate.js templates/email-basic.html examples/email-basic-data.json output/email-basic.html
 *   node scripts/generate.js templates/email-basic.html examples/email-basic-data.json output/email-basic.html --inject-css=css/email-safe.css
 *
 * Email templates:
 *   email-basic.html — Gmail/Outlook-safe HTML email. Table-based layout, inline-compatible
 *   CSS, 600px container, bulletproof CTA button with Outlook VML fallback.
 *   All CSS is inlined by default (no --no-inline-css flag needed).
 *
 * --inject-css=<path>
 *   Read the named CSS file and inject it as a <style> block immediately before
 *   </head>. Path is relative to the project root. Use this to push a shared
 *   stylesheet into the output without adding a <link> tag to the template.
 *   Example: --inject-css=css/email-safe.css
 *
 * Template syntax:
 *   {{KEY}}              — scalar value from data JSON
 *   {{#each KEY}}        — start loop over data[KEY] array
 *     {{PROP}}           — property on each array item
 *     {{#each NESTED}}   — nested loop (one level deep supported)
 *       {{PROP}}
 *     {{/each}}
 *   {{/each}}            — end loop
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ── CLI argument parsing ────────────────────────────────
const args       = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flags      = process.argv.slice(2).filter(a => a.startsWith('--'));
// Inline CSS by default — output must be self-contained to open from any location.
// Pass --no-inline-css to keep <link> tags (useful during template development).
const inlineCss  = !flags.includes('--no-inline-css');

// --inject-css=<path>  Inject a named CSS file as a <style> block before </head>.
// Path is relative to the project root.
const injectCssFlag = flags.find(f => f.startsWith('--inject-css='));
const injectCssFile = injectCssFlag ? injectCssFlag.slice('--inject-css='.length) : null;

const [templateArg, dataArg, outputArg] = args;

if (!templateArg || !dataArg) {
  console.error('Usage: node scripts/generate.js <template> <data-json> [output-html] [--no-inline-css]');
  process.exit(1);
}

// Resolve paths relative to the project root (one level up from /scripts/)
const root         = path.resolve(__dirname, '..');
const templatePath = path.resolve(root, templateArg);
const dataPath     = path.resolve(root, dataArg);

if (!fs.existsSync(templatePath)) {
  console.error(`Template not found: ${templatePath}`);
  process.exit(1);
}
if (!fs.existsSync(dataPath)) {
  console.error(`Data file not found: ${dataPath}`);
  process.exit(1);
}

let template = fs.readFileSync(templatePath, 'utf8');
const data   = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

// ── Template engine ─────────────────────────────────────

/**
 * Replace all {{KEY}} tokens with ctx[KEY].
 * Missing keys render as empty string (never throws).
 */
function renderScalars(text, ctx) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = ctx[key];
    return val != null ? String(val) : '';
  });
}

/**
 * Process {{#each KEY}}...{{/each}} blocks in a template string.
 * Correctly handles nested {{#each}} by counting depth (not lazy regex).
 * Calls itemRenderer(innerBlock, item) for each item in data[key].
 */
function processEach(tmpl, data, itemRenderer) {
  let result = '';
  let pos = 0;

  while (pos < tmpl.length) {
    // Find the next {{#each KEY}}
    const openRe = /\{\{#each (\w+)\}\}/g;
    openRe.lastIndex = pos;
    const openMatch = openRe.exec(tmpl);
    if (!openMatch) {
      result += tmpl.slice(pos);
      break;
    }

    // Append text before this block
    result += tmpl.slice(pos, openMatch.index);

    const blockStart = openMatch.index + openMatch[0].length;
    const key = openMatch[1];

    // Walk forward to find the BALANCED {{/each}}
    let depth = 1;
    let i = blockStart;
    let closeIndex = -1;
    while (i < tmpl.length) {
      const nextOpen  = tmpl.indexOf('{{#each ', i);
      const nextClose = tmpl.indexOf('{{/each}}', i);
      if (nextClose === -1) break; // unbalanced template
      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth++;
        i = nextOpen + 8; // step past '{{#each '
      } else {
        depth--;
        if (depth === 0) { closeIndex = nextClose; break; }
        i = nextClose + 9; // step past '{{/each}}'
      }
    }

    if (closeIndex === -1) {
      // Unbalanced — emit the opening tag as literal and keep scanning
      result += openMatch[0];
      pos = blockStart;
      continue;
    }

    const innerBlock = tmpl.slice(blockStart, closeIndex);
    const arr = data[key];
    if (Array.isArray(arr)) {
      result += arr.map(item => itemRenderer(innerBlock, item)).join('\n');
    }
    pos = closeIndex + 9; // step past '{{/each}}'
  }

  return result;
}

/**
 * Process {{#if KEY}}...{{/if}} blocks in a template string.
 * Renders the inner block only when ctx[KEY] is truthy and non-empty.
 * Uses lazy regex — {{#if}} blocks must not be nested.
 */
function processIf(tmpl, ctx) {
  return tmpl.replace(
    /\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, key, inner) => {
      const val = ctx[key];
      return (val != null && val !== '' && val !== false) ? inner : '';
    }
  );
}

/**
 * Render a block of template text against a data object.
 * Handles nested {{#each}} at any depth, and {{#if}} conditionals.
 */
function renderBlock(block, ctx) {
  block = processIf(block, ctx);
  block = processEach(block, ctx, (inner, item) => renderScalars(inner, item));
  return renderScalars(block, ctx);
}

/**
 * Full render: handle top-level {{#each}} loops, {{#if}} conditionals, then scalars.
 */
function render(tmpl, ctx) {
  tmpl = processEach(tmpl, ctx, (block, item) => renderBlock(block, item));
  tmpl = processIf(tmpl, ctx);
  return renderScalars(tmpl, ctx);
}

// ── Optional: inline CSS ────────────────────────────────

/**
 * Replace <link rel="stylesheet" href="..."> tags with
 * inline <style> blocks. Makes output fully self-contained.
 */
function inlineStylesheets(html, templateDir) {
  return html.replace(
    /<link\s+rel=["']stylesheet["']\s+href=["']([^"']+)["'][^>]*\/?>/gi,
    (tag, href) => {
      // Ignore external URLs
      if (/^https?:\/\//i.test(href)) return tag;

      const cssPath = path.resolve(templateDir, href);
      if (!fs.existsSync(cssPath)) {
        console.warn(`  Warning: stylesheet not found, skipping inline: ${cssPath}`);
        return tag;
      }
      const css = fs.readFileSync(cssPath, 'utf8');
      return `<style>\n${css}\n</style>`;
    }
  );
}

// ── Optional: inline images ─────────────────────────────

/**
 * Replace relative <img src="..."> paths with base64 data URIs.
 * Makes the output fully self-contained (no external file deps).
 */
function inlineImages(html, templateDir) {
  return html.replace(
    /<img([^>]*?)\ssrc=["']([^"']+)["']([^>]*)>/gi,
    (tag, before, src, after) => {
      if (/^(https?:\/\/|data:)/i.test(src)) return tag;
      const imgPath = path.resolve(templateDir, src);
      if (!fs.existsSync(imgPath)) {
        console.warn(`  Warning: image not found, skipping inline: ${imgPath}`);
        return tag;
      }
      const ext  = path.extname(imgPath).slice(1).toLowerCase();
      const mime = ext === 'svg' ? 'image/svg+xml'
                 : ext === 'jpg' ? 'image/jpeg'
                 : `image/${ext}`;
      const b64  = fs.readFileSync(imgPath).toString('base64');
      return `<img${before} src="data:${mime};base64,${b64}"${after}>`;
    }
  );
}

// ── Inject CSS file ─────────────────────────────────────

/**
 * If --inject-css=<file> was passed, read that CSS file and insert
 * it as a <style> block immediately before </head> in the output.
 * The path is resolved relative to the project root.
 */
function injectCss(html, cssFilePath) {
  const absPath = path.resolve(root, cssFilePath);
  if (!fs.existsSync(absPath)) {
    console.error(`Error: --inject-css file not found: ${absPath}`);
    process.exit(1);
  }
  const css = fs.readFileSync(absPath, 'utf8');
  const tag = `<style>\n/* injected: ${cssFilePath} */\n${css}\n</style>`;
  // Insert before </head>; fall back to prepending if </head> not found.
  if (html.includes('</head>')) {
    return html.replace('</head>', `${tag}\n</head>`);
  }
  return tag + '\n' + html;
}

// ── Run ──────────────────────────────────────────────────

let output = render(template, data);

if (inlineCss) {
  output = inlineStylesheets(output, path.dirname(templatePath));
  output = inlineImages(output, path.dirname(templatePath));
}

if (injectCssFile) {
  output = injectCss(output, injectCssFile);
}

if (outputArg) {
  const outputPath = path.resolve(root, outputArg);
  const outputDir  = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  fs.writeFileSync(outputPath, output, 'utf8');
  console.log(`Generated: ${path.relative(root, outputPath)}`);
} else {
  // Print to stdout so caller can pipe or redirect
  process.stdout.write(output);
}
