#!/usr/bin/env node

/**
 * Build Installer Script
 * Automated script to build installers with pre-flight checks
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Orient - Build Installer Script\n');

// Colors for console
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
};

function log(message, color = 'reset') {
  console.log(colors[color] + message + colors.reset);
}

function checkFile(filePath, description) {
  if (fs.existsSync(filePath)) {
    log(`✅ ${description}`, 'green');
    return true;
  } else {
    log(`❌ ${description} - NOT FOUND`, 'yellow');
    return false;
  }
}

// Pre-flight checks
log('📋 Running pre-flight checks...\n', 'blue');

let warnings = [];
let canBuild = true;

// Check essential files
checkFile('main.js', 'Electron main file');
checkFile('preload.js', 'Preload script');
checkFile('package.json', 'Package configuration');
checkFile('vite.config.js', 'Vite configuration');

// Check icons (warnings only)
if (!checkFile('src/renderer/assets/styles/orient.ico', 'Windows icon')) {
  warnings.push('Windows icon not found - default icon will be used');
}
if (!checkFile('src/renderer/assets/styles/Orient-logo.png', 'macOS/Linux icon')) {
  warnings.push('macOS/Linux icon not found - default icon will be used');
}

// Check database
if (checkFile('app.db', 'Database file')) {
  log('  ℹ️  Database found - will be included in installer', 'blue');
  log('  ℹ️  Consider running: npm run prepare-db', 'blue');
} else {
  log('  ℹ️  No database found - fresh database will be created on first run', 'blue');
}

// Check src directory
if (!checkFile('src', 'Source directory')) {
  log('❌ Source directory not found - cannot build', 'red');
  canBuild = false;
}

console.log('');

// Show warnings
if (warnings.length > 0) {
  log('⚠️  Warnings:', 'yellow');
  warnings.forEach(w => log('   ' + w, 'yellow'));
  console.log('');
}

// Ask user to continue
if (!canBuild) {
  log('❌ Cannot build - missing essential files', 'red');
  process.exit(1);
}

// Get platform from command line argument
const args = process.argv.slice(2);
const platform = args[0] || 'win';

let buildCommand;
switch (platform) {
  case 'win':
  case 'windows':
    buildCommand = 'npm run dist:win';
    log('🎯 Building for: Windows (.exe)', 'blue');
    break;
  case 'mac':
  case 'macos':
    buildCommand = 'npm run dist:mac';
    log('🎯 Building for: macOS (.dmg)', 'blue');
    break;
  case 'linux':
    buildCommand = 'npm run dist:linux';
    log('🎯 Building for: Linux (.AppImage, .deb)', 'blue');
    break;
  case 'all':
    buildCommand = 'npm run dist';
    log('🎯 Building for: All platforms', 'blue');
    break;
  default:
    log('❌ Unknown platform: ' + platform, 'red');
    log('Usage: node build-installer.js [win|mac|linux|all]', 'yellow');
    process.exit(1);
}

console.log('');
log('🔨 Starting build process...', 'blue');
log('This may take a few minutes...\n', 'blue');

try {
  // Run the build
  execSync(buildCommand, { stdio: 'inherit' });
  
  console.log('');
  log('✅ Build completed successfully!', 'green');
  log('📦 Installers are in the release/ folder', 'green');
  
  // List output files
  const releaseDir = path.join(__dirname, 'release');
  if (fs.existsSync(releaseDir)) {
    console.log('');
    log('📁 Generated files:', 'blue');
    const files = fs.readdirSync(releaseDir);
    files.forEach(file => {
      const stats = fs.statSync(path.join(releaseDir, file));
      if (stats.isFile()) {
        const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
        log(`   • ${file} (${sizeMB} MB)`, 'green');
      }
    });
  }
  
  console.log('');
  log('🎉 Done! You can now distribute the installer.', 'green');
  
} catch (error) {
  console.log('');
  log('❌ Build failed!', 'red');
  log('Error: ' + error.message, 'red');
  process.exit(1);
}

