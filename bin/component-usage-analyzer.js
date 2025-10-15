#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Configuration - uses parent project's directories
const PROJECT_ROOT = process.cwd();
const COMPONENTS_DIR = path.join(PROJECT_ROOT, 'src', 'components');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');
const USAGE_START = '// START: COMPONENT USAGE TOOL';
const USAGE_END = '// END: COMPONENT USAGE TOOL';

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

/**
 * Recursively get all files in a directory
 */
function getAllFiles(dirPath, arrayOfFiles = []) {
  if (!fs.existsSync(dirPath)) {
    console.error(`${colors.yellow}Warning: Directory not found: ${dirPath}${colors.reset}`);
    return arrayOfFiles;
  }

  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const filePath = path.join(dirPath, file);
    if (fs.statSync(filePath).isDirectory()) {
      arrayOfFiles = getAllFiles(filePath, arrayOfFiles);
    } else {
      arrayOfFiles.push(filePath);
    }
  });

  return arrayOfFiles;
}

/**
 * Get all component files from the components directory (root level only, no subdirectories)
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

    // Only include files (not directories) that end with .tsx or .ts
    if (stat.isFile() && (file.endsWith('.tsx') || file.endsWith('.ts'))) {
      componentFiles.push(filePath);
    }
  });

  return componentFiles;
}

/**
 * Extract component name from file path
 */
function getComponentName(filePath) {
  const fileName = path.basename(filePath);
  // Remove extension (.tsx, .ts)
  return fileName.replace(/\.(tsx|ts)$/, '');
}

/**
 * Get relative path from components directory for import matching
 */
function getComponentRelativePath(filePath) {
  return path.relative(COMPONENTS_DIR, filePath).replace(/\.(tsx|ts)$/, '');
}

/**
 * Search for component usages across the src directory
 */
function findComponentUsages(componentName, componentPath) {
  const usages = [];
  const storyUsages = [];
  const allSrcFiles = getAllFiles(SRC_DIR);
  const srcFiles = allSrcFiles.filter(
    (file) =>
      (file.endsWith('.tsx') || file.endsWith('.ts')) && file !== componentPath
  );

  // Match any import statement and capture both identifier and import path
  // This catches: import X from "path", import { X } from "path", import { X, Y } from "path"
  const anyImportPattern = /import\s+(?:(\w+)|(?:\{([^}]*)\}))\s+from\s+['"](.*?)['"']/gm;

  srcFiles.forEach((file) => {
    try {
      const content = fs.readFileSync(file, 'utf8');
      const isStoryFile = file.endsWith('.stories.tsx') || file.endsWith('.stories.ts');
      const componentRelPath = getComponentRelativePath(componentPath);
      const componentBaseName = path.basename(componentPath, path.extname(componentPath));

      let match;
      let found = false;

      // Check all import statements
      anyImportPattern.lastIndex = 0;
      while ((match = anyImportPattern.exec(content)) !== null) {
        const defaultImportName = match[1]; // For: import X from "..."
        const namedImports = match[2];       // For: import { X, Y } from "..."
        const importPath = match[3];         // The import path

        // Normalize the import path to check if it references our component
        // Handle both absolute (@/components/...) and relative (../../../../components/...) paths
        const normalizedImportPath = importPath.replace(/\\/g, '/');

        // For relative imports, resolve them to absolute paths
        let resolvedImportPath = null;
        if (importPath.startsWith('.')) {
          const fileDir = path.dirname(file);
          const resolved = path.resolve(fileDir, importPath);
          // Try with .tsx extension
          if (fs.existsSync(resolved + '.tsx')) {
            resolvedImportPath = resolved + '.tsx';
          } else if (fs.existsSync(resolved + '.ts')) {
            resolvedImportPath = resolved + '.ts';
          }
        }

        // Check if the import path matches our component file
        const pathMatches =
          normalizedImportPath.includes(`/components/${componentRelPath}`) ||
          normalizedImportPath.includes(`@/components/${componentRelPath}`) ||
          normalizedImportPath === `@/components/${componentBaseName}` ||
          normalizedImportPath.endsWith(`/components/${componentBaseName}`) ||
          (resolvedImportPath && resolvedImportPath === componentPath);

        // Also check if the component name appears in the imported identifiers
        // Parse named imports to check for exact matches (not substrings)
        let namedImportMatches = false;
        if (namedImports) {
          const importNames = namedImports.split(',').map(name => name.trim());
          namedImportMatches = importNames.some(name => name === componentName);
        }

        const nameMatches =
          (defaultImportName && defaultImportName === componentName) ||
          namedImportMatches;

        // Match if EITHER the path matches OR the name matches
        if (pathMatches || nameMatches) {
          if (!found) {
            const lineNumber = content.substring(0, match.index).split('\n').length;
            const usage = {
              file: path.relative(SRC_DIR, file),
              line: lineNumber,
            };

            if (isStoryFile) {
              storyUsages.push(usage);
            } else {
              usages.push(usage);
            }
            found = true;
          }
        }
      }
    } catch (error) {
      // Skip files that can't be read
    }
  });

  // Sort usages by file path
  return {
    usages: usages.sort((a, b) => a.file.localeCompare(b.file)),
    storyUsages: storyUsages.sort((a, b) => a.file.localeCompare(b.file)),
  };
}

/**
 * Remove existing usage comment block from file content
 */
function removeExistingCommentBlock(content) {
  const startIndex = content.indexOf(USAGE_START);
  if (startIndex === -1) {
    return content;
  }

  const endIndex = content.indexOf(USAGE_END, startIndex);
  if (endIndex === -1) {
    return content;
  }

  // Remove the block including the END line and any trailing newlines
  const beforeBlock = content.substring(0, startIndex);
  const afterBlock = content.substring(endIndex + USAGE_END.length);

  // Remove leading newlines from afterBlock
  const trimmedAfter = afterBlock.replace(/^\n+/, '');

  return beforeBlock + trimmedAfter;
}

/**
 * Generate usage comment block
 */
function generateUsageComment(usages, storyUsages) {
  let comment = `${USAGE_START}\n`;
  const totalUsages = usages.length + storyUsages.length;
  comment += `// Usage Count: ${totalUsages}\n`;
  comment += `//\n`;

  if (totalUsages === 0) {
    comment += `// No production usages found.\n`;
    comment += `// No Storybook stories found.\n`;
    comment += `// This component may be deprecated or unused.\n`;
  } else {
    if (usages.length > 0) {
      comment += `// Used in:\n`;
      usages.forEach((usage) => {
        comment += `// - ${usage.file}:${usage.line}\n`;
      });
    } else {
      comment += `// No production usages found.\n`;
    }

    if (storyUsages.length > 0) {
      if (usages.length > 0) {
        comment += `//\n`;
      }
      comment += `// Storybook stories:\n`;
      storyUsages.forEach((usage) => {
        comment += `// - ${usage.file}:${usage.line}\n`;
      });
    } else {
      if (usages.length > 0) {
        comment += `//\n`;
      }
      comment += `// No Storybook stories found.\n`;
    }
  }

  comment += `${USAGE_END}\n\n`;
  return comment;
}

/**
 * Add usage comment to component file
 */
function addUsageComment(componentPath, usages, storyUsages) {
  try {
    let content = fs.readFileSync(componentPath, 'utf8');

    // Remove existing comment block
    content = removeExistingCommentBlock(content);

    // Generate and prepend new comment
    const comment = generateUsageComment(usages, storyUsages);
    const updatedContent = comment + content;

    fs.writeFileSync(componentPath, updatedContent, 'utf8');
    return true;
  } catch (error) {
    console.error(`Error updating ${componentPath}:`, error.message);
    return false;
  }
}

/**
 * Main function
 */
function main() {
  console.log(`${colors.bright}${colors.blue}Component Usage Analyzer${colors.reset}\n`);
  console.log(`${colors.cyan}Scanning components directory...${colors.reset}`);

  // Get all component files
  const componentFiles = getAllComponentFiles();
  console.log(`${colors.green}Found ${componentFiles.length} component files${colors.reset}\n`);

  console.log(`${colors.cyan}Analyzing component usages...${colors.reset}`);

  let processedCount = 0;
  let usedCount = 0;
  let unusedCount = 0;
  const unusedComponents = [];

  // Process each component
  componentFiles.forEach((componentPath, index) => {
    const componentName = getComponentName(componentPath);
    const relativePath = path.relative(COMPONENTS_DIR, componentPath);

    // Show progress
    if ((index + 1) % 10 === 0 || index === componentFiles.length - 1) {
      process.stdout.write(`\rProcessing: ${index + 1}/${componentFiles.length} components...`);
    }

    // Find usages
    const { usages, storyUsages } = findComponentUsages(componentName, componentPath);

    // Add comment to file
    if (addUsageComment(componentPath, usages, storyUsages)) {
      processedCount++;
      if (usages.length === 0 && storyUsages.length === 0) {
        unusedCount++;
        unusedComponents.push({ name: componentName, path: relativePath });
      } else {
        usedCount++;
      }
    }
  });

  console.log('\n');
  console.log(`${colors.green}${colors.bright}✓ Analysis complete!${colors.reset}\n`);

  // Print summary
  console.log(`${colors.bright}Summary:${colors.reset}`);
  console.log(`  Total components: ${processedCount}`);
  console.log(`  ${colors.green}Components with usages: ${usedCount}${colors.reset}`);
  console.log(`  ${colors.yellow}Unused components: ${unusedCount}${colors.reset}`);

  // Print unused components if any
  if (unusedComponents.length > 0) {
    console.log(`\n${colors.yellow}${colors.bright}Unused Components:${colors.reset}`);
    unusedComponents.forEach((comp) => {
      console.log(`  ${colors.yellow}- ${comp.path}${colors.reset}`);
    });
  }

  console.log(`\n${colors.cyan}Usage comments have been added to all component files.${colors.reset}`);
}

// Run the script
main();
