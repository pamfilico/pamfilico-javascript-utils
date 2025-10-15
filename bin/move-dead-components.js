#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

// Configuration - uses parent project's directories
const PROJECT_ROOT = process.cwd();
const COMPONENTS_DIR = path.join(PROJECT_ROOT, 'src', 'components');
const DEAD_DIR = path.join(COMPONENTS_DIR, 'dead');

/**
 * Get all .tsx files in components directory (root level only, no subdirectories)
 */
function getAllComponentFiles() {
  if (!fs.existsSync(COMPONENTS_DIR)) {
    console.error(`${colors.yellow}Error: Components directory not found at ${COMPONENTS_DIR}${colors.reset}`);
    console.error(`${colors.cyan}Make sure you're running this from a project with src/components directory${colors.reset}`);
    process.exit(1);
  }

  const files = fs.readdirSync(COMPONENTS_DIR);
  const componentFiles = [];

  files.forEach((file) => {
    const filePath = path.join(COMPONENTS_DIR, file);
    const stat = fs.statSync(filePath);

    // Only include files (not directories) that end with .tsx
    if (stat.isFile() && file.endsWith('.tsx')) {
      componentFiles.push(filePath);
    }
  });

  return componentFiles;
}

/**
 * Check if component has Usage Count: 0
 */
function isUnusedComponent(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    // Look for the usage comment block
    let foundUsageTool = false;
    for (let i = 0; i < Math.min(lines.length, 20); i++) {
      const line = lines[i];

      if (line.includes('START: COMPONENT USAGE TOOL')) {
        foundUsageTool = true;
      }

      if (foundUsageTool && line.includes('Usage Count:')) {
        // Extract the count
        const match = line.match(/Usage Count:\s*(\d+)/);
        if (match) {
          const count = parseInt(match[1], 10);
          return count === 0;
        }
      }

      if (line.includes('END: COMPONENT USAGE TOOL')) {
        break;
      }
    }

    return false;
  } catch (error) {
    console.error(`${colors.red}Error reading file ${filePath}: ${error.message}${colors.reset}`);
    return false;
  }
}

/**
 * Move component to dead folder
 */
function moveToDeadFolder(filePath) {
  const relativePath = path.relative(COMPONENTS_DIR, filePath);
  const targetPath = path.join(DEAD_DIR, path.basename(filePath));

  // Ensure dead directory exists
  if (!fs.existsSync(DEAD_DIR)) {
    fs.mkdirSync(DEAD_DIR, { recursive: true });
  }

  // Check if file already exists in dead folder
  if (fs.existsSync(targetPath)) {
    console.log(`${colors.yellow}  Skipping ${relativePath} - already exists in dead folder${colors.reset}`);
    return false;
  }

  try {
    // Move the file
    fs.renameSync(filePath, targetPath);
    console.log(`${colors.green}  ✓ Moved ${relativePath} → dead/${path.basename(filePath)}${colors.reset}`);
    return true;
  } catch (error) {
    console.error(`${colors.red}  ✗ Error moving ${relativePath}: ${error.message}${colors.reset}`);
    return false;
  }
}

/**
 * Main function
 */
function main() {
  console.log(`${colors.bright}${colors.blue}Move Dead Components${colors.reset}\n`);

  console.log(`${colors.cyan}Scanning components directory...${colors.reset}`);
  const componentFiles = getAllComponentFiles();
  console.log(`${colors.green}Found ${componentFiles.length} component files (root level only)${colors.reset}\n`);

  console.log(`${colors.cyan}Identifying unused components...${colors.reset}`);
  const unusedComponents = [];

  for (const file of componentFiles) {
    if (isUnusedComponent(file)) {
      unusedComponents.push(file);
    }
  }

  if (unusedComponents.length === 0) {
    console.log(`${colors.green}${colors.bright}No unused components found!${colors.reset}`);
    console.log(`${colors.dim}All components are being used in the codebase.${colors.reset}`);
    return;
  }

  console.log(`${colors.yellow}Found ${unusedComponents.length} unused component(s)${colors.reset}\n`);

  console.log(`${colors.cyan}Moving unused components to dead folder...${colors.reset}`);
  let movedCount = 0;
  let skippedCount = 0;

  for (const file of unusedComponents) {
    const moved = moveToDeadFolder(file);
    if (moved) {
      movedCount++;
    } else {
      skippedCount++;
    }
  }

  console.log(`\n${colors.bright}${colors.green}✓ Operation complete!${colors.reset}`);
  console.log(`${colors.bright}Summary:${colors.reset}`);
  console.log(`  ${colors.green}Moved: ${movedCount}${colors.reset}`);
  if (skippedCount > 0) {
    console.log(`  ${colors.yellow}Skipped: ${skippedCount}${colors.reset}`);
  }
}

// Run the script
main();
