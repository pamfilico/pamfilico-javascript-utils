#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

// Find the parent project's package.json
// When installed as a dependency, this script runs from node_modules/@pamfilico/javascript-utils
const parentPackageJsonPath = path.join(process.cwd(), 'package.json');

// Scripts to add
const scriptsToAdd = {
  'component-usage': 'component-usage-analyzer',
  'move-dead-components': 'move-dead-components',
};

function addScriptsToPackageJson() {
  // Check if parent package.json exists
  if (!fs.existsSync(parentPackageJsonPath)) {
    console.log(`${colors.yellow}⚠ Parent package.json not found. Skipping script injection.${colors.reset}`);
    return;
  }

  try {
    // Read parent package.json
    const packageJson = JSON.parse(fs.readFileSync(parentPackageJsonPath, 'utf8'));

    // Ensure scripts object exists
    if (!packageJson.scripts) {
      packageJson.scripts = {};
    }

    let modified = false;
    const addedScripts = [];

    // Add scripts if they don't already exist
    Object.entries(scriptsToAdd).forEach(([scriptName, scriptCommand]) => {
      if (!packageJson.scripts[scriptName]) {
        packageJson.scripts[scriptName] = scriptCommand;
        modified = true;
        addedScripts.push(scriptName);
      }
    });

    // Write back to package.json if modified
    if (modified) {
      fs.writeFileSync(
        parentPackageJsonPath,
        JSON.stringify(packageJson, null, 2) + '\n',
        'utf8'
      );

      console.log(`${colors.green}✓ @pamfilico/javascript-utils: Added npm scripts to package.json${colors.reset}`);
      addedScripts.forEach((script) => {
        console.log(`${colors.cyan}  - npm run ${script}${colors.reset}`);
      });
    } else {
      console.log(`${colors.cyan}✓ @pamfilico/javascript-utils: Scripts already present in package.json${colors.reset}`);
    }
  } catch (error) {
    console.error(`${colors.yellow}⚠ Error adding scripts to package.json: ${error.message}${colors.reset}`);
  }
}

// Run only if not in CI environment (to avoid modifying package.json during builds)
if (!process.env.CI) {
  addScriptsToPackageJson();
}
