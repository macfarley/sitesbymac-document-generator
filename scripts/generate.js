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
 *   --inline-css    Replace <link> stylesheet tags with inlined <style>
 *                   blocks for a fully self-contained HTML file.
 *
 * Examples:
 *   node scripts/generate.js templates/resume-two-col.html examples/resume-data.json
 *   node scripts/generate.js templates/letterhead-letter.html examples/letter-data.json output/letter.html
 *   node scripts/generate.js templates/proposal.html examples/proposal-data.json output/proposal.html --inline-css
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
const inlineCss  = flags.includes('--inline-css');

const [templateArg, dataArg, outputArg] = args;

if (!templateArg || !dataArg) {
  console.error('Usage: node scripts/generate.js <template> <data-json> [output-html] [--inline-css]');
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
 * Render a block of template text against a data object.
 * Handles nested {{#each}} one level deep.
 */
function renderBlock(block, ctx) {
  // Handle nested {{#each KEY}}...{{/each}}
  block = block.replace(
    /\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_, key, inner) => {
      const arr = ctx[key];
      if (!Array.isArray(arr)) return '';
      return arr.map(item => renderScalars(inner, item)).join('\n');
    }
  );
  return renderScalars(block, ctx);
}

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
 * Full render: handle top-level {{#each}} loops, then scalars.
 */
function render(tmpl, ctx) {
  // Top-level {{#each KEY}}...{{/each}}
  tmpl = tmpl.replace(
    /\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_, key, block) => {
      const arr = ctx[key];
      if (!Array.isArray(arr)) return '';
      return arr.map(item => renderBlock(block, item)).join('\n');
    }
  );
  // Top-level scalars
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

// ── Run ──────────────────────────────────────────────────

let output = render(template, data);

if (inlineCss) {
  output = inlineStylesheets(output, path.dirname(templatePath));
  output = inlineImages(output, path.dirname(templatePath));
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
