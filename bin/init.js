#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

// Find the project's package.json (where the command is run from)
const projectRoot = process.cwd();
const packageJsonPath = path.join(projectRoot, 'package.json');

// Scripts to add
const scriptsToAdd = {
  'component-usage': 'component-usage-analyzer',
  'move-dead-components': 'move-dead-components',
};

console.log(`${colors.bright}${colors.blue}@pamfilico/javascript-utils Init${colors.reset}\n`);

// Check if package.json exists
if (!fs.existsSync(packageJsonPath)) {
  console.error(`${colors.yellow}✗ No package.json found in current directory${colors.reset}`);
  console.error(`${colors.cyan}  Please run this command from your project root${colors.reset}`);
  process.exit(1);
}

try {
  // Read package.json
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

  // Ensure scripts object exists
  if (!packageJson.scripts) {
    packageJson.scripts = {};
  }

  let modified = false;
  const addedScripts = [];
  const existingScripts = [];

  // Add scripts if they don't already exist
  Object.entries(scriptsToAdd).forEach(([scriptName, scriptCommand]) => {
    if (!packageJson.scripts[scriptName]) {
      packageJson.scripts[scriptName] = scriptCommand;
      modified = true;
      addedScripts.push(scriptName);
    } else {
      existingScripts.push(scriptName);
    }
  });

  // Write back to package.json if modified
  if (modified) {
    fs.writeFileSync(
      packageJsonPath,
      JSON.stringify(packageJson, null, 2) + '\n',
      'utf8'
    );

    console.log(`${colors.green}✓ Successfully added npm scripts to package.json${colors.reset}\n`);
    addedScripts.forEach((script) => {
      console.log(`${colors.cyan}  + npm run ${script}${colors.reset}`);
    });

    if (existingScripts.length > 0) {
      console.log(`\n${colors.yellow}Scripts already present (skipped):${colors.reset}`);
      existingScripts.forEach((script) => {
        console.log(`${colors.yellow}  - npm run ${script}${colors.reset}`);
      });
    }
  } else {
    console.log(`${colors.cyan}✓ All scripts are already present in package.json${colors.reset}\n`);
    existingScripts.forEach((script) => {
      console.log(`${colors.cyan}  - npm run ${script}${colors.reset}`);
    });
  }

  console.log(`\n${colors.green}✓ Initialization complete!${colors.reset}`);
  console.log(`${colors.cyan}You can now run:${colors.reset}`);
  console.log(`  ${colors.bright}npm run component-usage${colors.reset} - Analyze component usage`);
  console.log(`  ${colors.bright}npm run move-dead-components${colors.reset} - Move unused components to dead folder`);
} catch (error) {
  console.error(`${colors.yellow}✗ Error: ${error.message}${colors.reset}`);
  process.exit(1);
}
