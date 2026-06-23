const fs = require('fs-extra');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');
const rootDir = path.join(__dirname, '..');

async function copyBuild() {
  // Copy manifest.json if it exists in root
  const manifestSrc = path.join(rootDir, 'manifest.json');
  const manifestDest = path.join(distDir, 'manifest.json');
  
  if (await fs.pathExists(manifestSrc)) {
    await fs.copy(manifestSrc, manifestDest);
    console.log('Copied manifest.json to dist');
  }

  // Copy icons if they exist
  const iconsSrc = path.join(rootDir, 'public', 'icons');
  const iconsDest = path.join(distDir, 'icons');
  
  if (await fs.pathExists(iconsSrc)) {
    await fs.copy(iconsSrc, iconsDest);
    console.log('Copied icons to dist');
  }

  // Copy popup.html to dist
  const popupSrc = path.join(rootDir, 'popup.html');
  const popupDest = path.join(distDir, 'popup.html');
  
  if (await fs.pathExists(popupSrc)) {
    await fs.copy(popupSrc, popupDest);
    console.log('Copied popup.html to dist');
  }

  console.log('Build copy complete!');
}

copyBuild().catch(console.error);
