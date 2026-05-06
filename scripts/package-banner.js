#!/usr/bin/env node
/**
 * SitesByMac Banner Ad Packager
 * ===============================
 * Generates a self-contained HTML5 banner ad and packages it into a
 * zip file suitable for upload to ad networks (Google DV360, Sizmek, etc.).
 *
 * Usage:
 *   node scripts/package-banner.js <template> <data-json> <banner-name> [--no-inline-images]
 *
 * Arguments:
 *   template       Path to the HTML template (e.g. templates/banner-ad-300x250.html)
 *   data-json      Path to the data JSON file (e.g. examples/banner-concert-warrant-data.json)
 *   banner-name    Output name, no extension (e.g. warrant-concert-300x250)
 *
 * Flags:
 *   --no-inline-images   Keep img src paths as-is; copy assets/ folder into the
 *                        output directory instead. Use this when images are large
 *                        and you need the zip to reference separate asset files.
 *                        Default: images are base64-inlined (single-file HTML).
 *
 * Output:
 *   output/<banner-name>/index.html   — generated banner HTML
 *   output/<banner-name>.zip          — zipped package for ad network delivery
 *
 * Notes:
 *   • Most ad networks enforce a 150KB total bundle weight.
 *   • With --no-inline-images, set img tokens to asset filenames (e.g. "band.jpg")
 *     and place those files in assets/. They will be copied into the zip.
 *   • Without the flag (default), img tokens can be local paths OR full CDN URLs.
 *     CDN URLs are never inlined regardless of flag.
 *   • Requires the system `zip` command (standard on Linux and macOS).
 *     On Windows, install Info-ZIP or use WSL.
 *
 * Examples:
 *   # Self-contained single-file (all images inlined):
 *   node scripts/package-banner.js templates/banner-ad-300x250.html examples/banner-concert-warrant-data.json warrant-concert-300x250
 *
 *   # Separate asset files (images NOT inlined, kept as files in zip):
 *   node scripts/package-banner.js templates/banner-ad-300x250.html examples/banner-concert-warrant-data.json warrant-concert-300x250 --no-inline-images
 */

'use strict';

const fs            = require('fs');
const path          = require('path');
const { execSync }  = require('child_process');

// ── Parse args ──────────────────────────────────────────
const args          = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flags         = process.argv.slice(2).filter(a => a.startsWith('--'));
const inlineImages  = !flags.includes('--no-inline-images');

const [templateArg, dataArg, bannerName] = args;

if (!templateArg || !dataArg || !bannerName) {
  console.error('Usage: node scripts/package-banner.js <template> <data-json> <banner-name> [--no-inline-images]');
  process.exit(1);
}

const root        = path.resolve(__dirname, '..');
const templatePath = path.resolve(root, templateArg);
const dataPath     = path.resolve(root, dataArg);
const outputDir   = path.resolve(root, 'output', bannerName);
const outputHtml  = path.join(outputDir, 'index.html');
const outputZip   = path.resolve(root, 'output', `${bannerName}.zip`);

// Verify inputs
if (!fs.existsSync(templatePath)) {
  console.error(`Template not found: ${templatePath}`);
  process.exit(1);
}
if (!fs.existsSync(dataPath)) {
  console.error(`Data file not found: ${dataPath}`);
  process.exit(1);
}

// ── Step 1: Generate HTML via generate.js ───────────────
console.log('Generating banner HTML...');

// Build the generate.js command; add --no-inline-css when we don't want
// images inlined (generate.js uses one flag that controls both CSS and images,
// so we extract CSS inline separately below).
const generateCmd = inlineImages
  ? `node "${path.join(root, 'scripts', 'generate.js')}" "${templateArg}" "${dataArg}" "output/${bannerName}/index.html"`
  : `node "${path.join(root, 'scripts', 'generate.js')}" "${templateArg}" "${dataArg}" "output/${bannerName}/index.html" --no-inline-css`;

try {
  execSync(generateCmd, { cwd: root, stdio: 'inherit' });
} catch (err) {
  console.error('Generation failed. See error above.');
  process.exit(1);
}

// ── Step 2: If --no-inline-images, copy referenced assets ──
if (!inlineImages) {
  console.log('Copying referenced assets...');

  const data       = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const assetsDir  = path.resolve(root, 'assets');
  const outAssets  = path.join(outputDir, 'assets');

  if (!fs.existsSync(outAssets)) {
    fs.mkdirSync(outAssets, { recursive: true });
  }

  // Copy any data values that look like image filenames (not URLs)
  const imageKeys = ['imgHeadline', 'imgSupporting', 'imgVenue', 'img1', 'img2', 'img3'];
  let   copied    = 0;
  for (const key of imageKeys) {
    const val = data[key];
    if (!val || /^https?:\/\//i.test(val)) continue;
    const src  = path.join(assetsDir, val);
    const dest = path.join(outAssets, val);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      console.log(`  Copied: assets/${val}`);
      copied++;
    } else {
      console.warn(`  Warning: asset not found, skipping: ${src}`);
    }
  }

  if (copied > 0) {
    // Update img src paths in the generated HTML to point to ./assets/
    let html = fs.readFileSync(outputHtml, 'utf8');
    for (const key of imageKeys) {
      const val = data[key];
      if (!val || /^https?:\/\//i.test(val)) continue;
      // Replace ../assets/<filename> → assets/<filename> (relative from outputDir)
      html = html.replaceAll(`../assets/${val}`, `assets/${val}`);
    }
    fs.writeFileSync(outputHtml, html, 'utf8');
    console.log('  Updated img src paths → assets/<file>');
  }
}

// ── Step 3: Zip the output directory ────────────────────
console.log(`Packaging zip: output/${bannerName}.zip`);

// Remove stale zip if it exists
if (fs.existsSync(outputZip)) {
  fs.unlinkSync(outputZip);
}

try {
  // -r  recursive (needed if assets/ folder is included)
  // The zip is created from inside outputDir so paths inside the zip
  // are relative (index.html, assets/band.jpg, etc.) not absolute.
  execSync(`zip -r "${outputZip}" .`, { cwd: outputDir, stdio: 'inherit' });
  console.log(`\nDone!`);
  console.log(`  HTML : output/${bannerName}/index.html`);
  console.log(`  ZIP  : output/${bannerName}.zip`);

  // Print zip size
  const sizeByes = fs.statSync(outputZip).size;
  const sizeKB   = (sizeByes / 1024).toFixed(1);
  const over150  = sizeByes > 150 * 1024;
  console.log(`  Size : ${sizeKB} KB${over150 ? '  ⚠️  EXCEEDS 150 KB limit — use CDN URLs for images' : '  ✓'}`);
} catch (err) {
  if (err.message && err.message.includes('zip')) {
    console.error('\nError: `zip` command not found.');
    console.error('Install Info-ZIP (Linux: apt install zip / brew install zip on macOS).');
    console.error(`Alternatively, zip the folder manually:\n  cd output && zip -r ${bannerName}.zip ${bannerName}/`);
  } else {
    console.error('Zip failed:', err.message);
  }
  process.exit(1);
}
