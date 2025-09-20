import { $ } from "bun";

interface FileStats {
  additions: number;
  deletions: number;
}

interface StagedChanges {
  files: string[];
  stats: Record<string, FileStats>;
  diff: string;
}

async function checkGitRepo(): Promise<boolean> {
  try {
    await $`git rev-parse --git-dir`.quiet();
    return true;
  } catch {
    return false;
  }
}

async function checkIfAnythingStaged(): Promise<boolean> {
  try {
    const stagedFiles = await $`git diff --cached --name-only`.text();
    return stagedFiles.trim().length > 0;
  } catch {
    return false;
  }
}

async function getStagedChanges(): Promise<StagedChanges> {
  try {
    const filesOutput = await $`git diff --cached --name-only`.text();
    const statsOutput = await $`git diff --cached --numstat`.text();
    const diffOutput = await $`git diff --cached`.text();

    const fileList = filesOutput
      .trim()
      .split("\n")
      .filter((f) => f);

    const fileStats: Record<string, FileStats> = {};
    statsOutput
      .trim()
      .split("\n")
      .forEach((line) => {
        const [additions, deletions, filename] = line.split("\t");
        if (filename) {
          fileStats[filename] = {
            additions: parseInt(additions as string, 10) || 0,
            deletions: parseInt(deletions as string, 10) || 0,
          };
        }
      });

    return {
      files: fileList,
      stats: fileStats,
      diff: diffOutput,
    };
  } catch {
    return { files: [], stats: {}, diff: "" };
  }
}

function analyzeFileType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  const basename = filename.split("/").pop() || "";
  const dirPath = filename.split("/").slice(0, -1).join("/");

  // Configuration files
  if (
    ["json", "yml", "yaml", "toml", "ini", "conf", "config"].includes(ext) ||
    basename.match(
      /^(\.env|\.gitignore|\.dockerignore|Dockerfile|docker-compose|package\.json|package-lock\.json|yarn\.lock|bun\.lockb|\.npmrc)$/,
    )
  ) {
    return "config";
  }

  // Documentation
  if (
    ["md", "txt", "rst", "adoc", "pdf", "doc", "docx"].includes(ext) ||
    basename.match(/^(README|CHANGELOG|LICENSE|CONTRIBUTING|AUTHORS)/i)
  ) {
    return "docs";
  }

  // Test files
  if (
    dirPath.includes("__tests__") ||
    dirPath.includes("test") ||
    dirPath.includes("tests") ||
    filename.includes(".test.") ||
    filename.includes(".spec.") ||
    basename.startsWith("test_") ||
    basename.endsWith("_test") ||
    basename.startsWith("spec_") ||
    basename.endsWith("_spec")
  ) {
    return "test";
  }

  // Build/CI files
  if (
    dirPath.includes(".github") ||
    dirPath.includes(".gitlab") ||
    dirPath.includes("ci") ||
    dirPath.includes("build") ||
    dirPath.includes("scripts") ||
    basename.match(
      /^(Makefile|Dockerfile|docker-compose|gulpfile|webpack|rollup|vite|tsconfig|jest\.config|babel\.config|\.eslintrc|\.prettierrc)/,
    )
  ) {
    return "ci";
  }

  // Source code
  if (
    [
      "js",
      "ts",
      "jsx",
      "tsx",
      "py",
      "go",
      "rs",
      "java",
      "cpp",
      "c",
      "h",
      "hpp",
      "cs",
      "php",
      "rb",
      "swift",
      "kt",
      "scala",
      "dart",
      "lua",
      "pl",
      "r",
      "m",
      "sh",
      "sql",
    ].includes(ext)
  ) {
    return "source";
  }

  // Styles
  if (["css", "scss", "sass", "less", "styl", "pcss"].includes(ext)) {
    return "style";
  }

  // Assets
  if (
    ["png", "jpg", "jpeg", "gif", "svg", "ico", "webp", "avif"].includes(ext) ||
    ["mp4", "webm", "mov", "avi", "mkv"].includes(ext) ||
    ["mp3", "wav", "ogg", "flac"].includes(ext) ||
    ["woff", "woff2", "ttf", "eot"].includes(ext)
  ) {
    return "asset";
  }

  return "misc";
}

function detectChangeType(
  diff: string,
  fileStats: Record<string, FileStats>,
): string {
  const diffLower = diff.toLowerCase();

  // Breaking changes (highest priority)
  if (
    diffLower.includes("breaking") ||
    diffLower.includes("major") ||
    diffLower.includes("removed") ||
    diffLower.includes("deleted") ||
    diff.includes("BREAKING") ||
    diff.includes("!!")
  ) {
    return "feat!";
  }

  // New features
  if (
    diffLower.includes("add") ||
    diffLower.includes("new") ||
    diffLower.includes("feature") ||
    diffLower.includes("implement") ||
    diffLower.includes("create") ||
    diff.includes("+++") // New files
  ) {
    return "feat";
  }

  // Bug fixes
  if (
    diffLower.includes("fix") ||
    diffLower.includes("bug") ||
    diffLower.includes("error") ||
    diffLower.includes("issue") ||
    diffLower.includes("resolve") ||
    diffLower.includes("correct")
  ) {
    return "fix";
  }

  // Performance improvements
  if (
    diffLower.includes("performance") ||
    diffLower.includes("optimize") ||
    diffLower.includes("faster") ||
    diffLower.includes("speed") ||
    diffLower.includes("slow") ||
    diffLower.includes("efficient")
  ) {
    return "perf";
  }

  // Refactoring
  if (
    diffLower.includes("refactor") ||
    diffLower.includes("restructure") ||
    diffLower.includes("reorganize") ||
    diffLower.includes("clean") ||
    diffLower.includes("simplify") ||
    diffLower.includes("improve")
  ) {
    return "refactor";
  }

  // Styling changes
  if (
    diffLower.includes("style") ||
    diffLower.includes("format") ||
    diffLower.includes("lint") ||
    diffLower.includes("prettier") ||
    diffLower.includes("indent") ||
    diffLower.includes("whitespace")
  ) {
    return "style";
  }

  // Documentation updates
  if (
    diffLower.includes("readme") ||
    diffLower.includes("document") ||
    diffLower.includes("comment") ||
    diffLower.includes("docstring")
  ) {
    return "docs";
  }

  // Testing updates
  if (
    diffLower.includes("test") ||
    diffLower.includes("spec") ||
    diffLower.includes("assert") ||
    diffLower.includes("mock") ||
    diffLower.includes("coverage")
  ) {
    return "test";
  }

  // Dependency updates
  if (
    diffLower.includes("package") ||
    diffLower.includes("dependency") ||
    diffLower.includes("version") ||
    diff.includes("package.json") ||
    diff.includes("yarn.lock") ||
    diff.includes("package-lock.json")
  ) {
    return "chore";
  }

  // Check if mostly deletions (cleanup)
  const totalAdditions = Object.values(fileStats).reduce(
    (sum, s) => sum + s.additions,
    0,
  );
  const totalDeletions = Object.values(fileStats).reduce(
    (sum, s) => sum + s.deletions,
    0,
  );

  if (totalDeletions > totalAdditions * 2) {
    return "refactor";
  }

  return "chore";
}

function extractSubjectFromDiff(
  diff: string,
  fileTypes: Record<string, string[]>,
): string {
  const lines = diff.split("\n");
  const addedLines = lines.filter(
    (line) => line.startsWith("+") && !line.startsWith("+++"),
  );

  // Look for common commit message patterns
  for (const line of addedLines) {
    const cleanLine = line.substring(1).trim();

    // Skip empty lines and comments
    if (!cleanLine || cleanLine.startsWith("//") || cleanLine.startsWith("#")) {
      continue;
    }

    // Extract function/class names from common patterns
    const funcMatch = cleanLine.match(
      /(?:function|def|class)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/,
    );
    if (funcMatch) {
      return `add ${funcMatch[1]} function`;
    }

    // Extract component names
    const componentMatch = cleanLine.match(
      /(?:class|const)\s+([A-Z][a-zA-Z0-9]*)\s*[=:(]/,
    );
    if (componentMatch) {
      return `add ${componentMatch[1]} component`;
    }

    // Extract method names
    const methodMatch = cleanLine.match(
      /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\([^)]*\)\s*\{/,
    );
    if (
      methodMatch &&
      methodMatch[1] !== "if" &&
      methodMatch[1] !== "for" &&
      methodMatch[1] !== "while"
    ) {
      return `add ${methodMatch[1]} method`;
    }
  }

  // Fallback based on file types
  if (fileTypes.source) {
    return "update source code";
  }
  if (fileTypes.docs) {
    return "update documentation";
  }
  if (fileTypes.test) {
    return "update tests";
  }
  if (fileTypes.config) {
    return "update configuration";
  }

  return "update files";
}

function generateCommitMessage(changes: StagedChanges): string {
  const { files, stats, diff } = changes;

  if (files.length === 0) {
    return "chore: empty commit";
  }

  // Analyze file types
  const fileTypes: Record<string, string[]> = {};
  files.forEach((file) => {
    const type = analyzeFileType(file);
    if (!fileTypes[type]) {
      fileTypes[type] = [];
    }
    fileTypes[type].push(file);
  });

  // Determine primary change type
  let changeType = detectChangeType(diff, stats);

  // Override change type based on file types when appropriate
  const types = Object.keys(fileTypes);
  if (types.length === 1) {
    switch (types[0]) {
      case "docs":
        changeType = "docs";
        break;
      case "test":
        changeType = "test";
        break;
      case "ci":
        changeType = "ci";
        break;
      case "style":
        changeType = "style";
        break;
    }
  }

  // Generate description
  let description = "";

  if (files.length === 1) {
    const file = files[0];
    const filename = file?.split("/").pop() || file;

    switch (changeType) {
      case "feat":
        description = `add new changes to ${filename}`;
        break;
      case "feat!":
        description = `breaking change in ${filename}`;
        break;
      case "fix":
        description = `resolve issue in ${filename}`;
        break;
      case "docs":
        description = `update documentation in ${filename}`;
        break;
      case "test":
        description = `update tests in ${filename}`;
        break;
      case "style":
        description = `update styles in ${filename}`;
        break;
      case "refactor":
        description = `refactor code in ${filename}`;
        break;
      case "perf":
        description = `improve performance in ${filename}`;
        break;
      case "ci":
        description = `update CI configuration in ${filename}`;
        break;
      default:
        description = `update ${filename}`;
    }
  } else {
    // Multiple files - more intelligent grouping
    const fileCount = files.length;
    // const primaryType = Object.keys(fileTypes)[0] || "misc";

    // Special handling for mixed file types
    if (fileTypes.config && fileTypes.source) {
      description = "update configuration and source files";
    } else if (fileTypes.docs && fileTypes.source) {
      description = "update documentation and source files";
    } else if (fileTypes.test && fileTypes.source) {
      description = "update tests and source files";
    } else if (fileTypes.source) {
      description = `update ${fileCount} source files`;
    } else if (fileTypes.docs) {
      const docCount = fileTypes.docs.length;
      description = `update ${docCount} documentation file${docCount > 1 ? "s" : ""}`;
    } else if (fileTypes.test) {
      const testCount = fileTypes.test.length;
      description = `update ${testCount} test file${testCount > 1 ? "s" : ""}`;
    } else if (fileTypes.config) {
      description = "update configuration files";
    } else if (fileTypes.ci) {
      description = "update CI/CD configuration";
    } else if (fileTypes.style) {
      description = "update styling files";
    } else {
      description = extractSubjectFromDiff(diff, fileTypes);
    }

    // Add specific files for small changes
    if (fileCount <= 3) {
      const filenames = files.map((f) => f.split("/").pop() || f).join(", ");
      description += ` (${filenames})`;
    } else if (fileCount <= 5) {
      description += ` (${fileCount} files)`;
    }
  }

  // Clean up the description
  description = description
    .replace(/\s+/g, " ") // Remove extra spaces
    .replace(/\s+\)/g, ")") // Fix spacing before closing parenthesis
    .trim();

  return `${changeType}: ${description}`;
}

function generateCommitDescription(changes: StagedChanges): string {
  const { files, stats } = changes;
  if (files.length === 0) return "";

  let description = "";

  // Group files by type
  const fileTypes: Record<string, string[]> = {};
  files.forEach((file) => {
    const type = analyzeFileType(file);
    if (!fileTypes[type]) {
      fileTypes[type] = [];
    }
    fileTypes[type].push(file);
  });

  // Add file type sections
  const typeLabels: Record<string, string> = {
    source: "Source files",
    config: "Configuration files",
    docs: "Documentation files",
    test: "Test files",
    style: "Style files",
    asset: "Asset files",
    ci: "CI/CD files",
    misc: "Other files",
  };

  Object.entries(fileTypes).forEach(([type, fileList]) => {
    description += `\n${typeLabels[type] || "Files"}:\n`;
    fileList.forEach((file) => {
      const fileStats = stats[file];
      const additions = fileStats?.additions || 0;
      const deletions = fileStats?.deletions || 0;
      description += `  ${file} (+${additions}/-${deletions})\n`;
    });
  });

  // Add summary statistics
  const totalAdditions = Object.values(stats).reduce(
    (sum, s) => sum + s.additions,
    0,
  );
  const totalDeletions = Object.values(stats).reduce(
    (sum, s) => sum + s.deletions,
    0,
  );
  const totalFiles = files.length;

  description += `\nSummary: ${totalFiles} file${totalFiles !== 1 ? "s" : ""} changed (+${totalAdditions}/-${totalDeletions})`;

  return description.trim();
}

async function autoCommit(): Promise<void> {
  console.log("🔍 Analyzing changes...\n");

  if (!(await checkGitRepo())) {
    console.log("❌ Not a git repository. Run 'git init' first.");
    process.exit(1);
  }

  // Check for staged changes, if none, stage all changes
  if (!(await checkIfAnythingStaged())) {
    console.log("📁 No staged changes found. Staging all changes...");
    try {
      await $`git add .`.quiet();
      console.log("✅ All changes staged\n");
    } catch (error: any) {
      console.log("❌ Error staging files:", error.message);
      process.exit(1);
    }
  }

  // Get staged changes
  const changes = await getStagedChanges();

  if (changes.files.length === 0) {
    console.log("📭 No changes to commit");
    return;
  }

  // Generate auto commit message and description
  const autoCommitMessage = generateCommitMessage(changes);
  const autoCommitDescription = generateCommitDescription(changes);

  console.log("📊 Changes Summary:");
  console.log("─".repeat(40));

  // Show file statistics
  changes.files.forEach((file) => {
    const stats = changes.stats[file];
    const type = analyzeFileType(file);
    const typeEmoji =
      {
        source: "🔧",
        config: "⚙️",
        docs: "📝",
        test: "🧪",
        style: "🎨",
        asset: "🖼️",
        ci: "🚀",
        misc: "📄",
      }[type] || "📄";

    console.log(
      `  ${typeEmoji} ${file} (+${stats?.additions || 0}/-${stats?.deletions || 0})`,
    );
  });

  console.log("─".repeat(40));

  // Ask user if they want to use custom message
  const useCustom = prompt(
    "Do you want to use a custom commit message? (y/N): ",
  );

  let commitMessage: string;
  let commitDescription: string;

  if (useCustom?.toLowerCase() === "y") {
    // Get custom commit message from user
    const customMessage = prompt("Enter your commit message: ");
    if (!customMessage || customMessage.trim().length === 0) {
      console.log(
        "❌ No commit message provided. Using auto-generated message.",
      );
      commitMessage = autoCommitMessage;
      commitDescription = autoCommitDescription;
    } else {
      commitMessage = customMessage.trim();
      commitDescription = autoCommitDescription; // Still use auto-generated description
      console.log(
        "✅ Using custom commit message with auto-generated description",
      );
    }
  } else {
    // Use auto-generated message and description
    commitMessage = autoCommitMessage;
    commitDescription = autoCommitDescription;
    console.log("✅ Using auto-generated commit message and description");
  }

  console.log(`\n📝 Final commit message:`);
  console.log(`   "${commitMessage}"`);
  if (commitDescription) {
    console.log(`\n📄 Commit description:`);
    console.log(
      commitDescription
        .split("\n")
        .map((line) => `   ${line}`)
        .join("\n"),
    );
  }

  // Ask for final confirmation
  const confirm = prompt("\nProceed with commit? (y/N): ");

  if (confirm?.toLowerCase() === "y") {
    try {
      // Use git's -m flag with proper multiline support
      const fullCommitMessage = commitDescription
        ? `${commitMessage}\n\n${commitDescription}`
        : commitMessage;

      // Use array syntax to properly pass multiline messages
      await $`git commit -m ${fullCommitMessage}`;

      console.log("✅ Commit created successfully!");

      // Show recent commits
      const recentCommits = await $`git log --oneline -3`.text();
      console.log("\n📚 Recent commits:");
      console.log(recentCommits);
    } catch (error: any) {
      console.log("❌ Error creating commit:", error.message);
    }
  } else {
    console.log("❌ Commit cancelled");
  }
}

// CLI interface
const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`
🤖 Intelligent Auto Commit Generator

Usage:
  bun run commit.ts              # Interactive commit with confirmation
  bun run commit.ts --auto       # Auto commit without confirmation
  bun run commit.ts --dry-run    # Show generated message without committing

Features:
  ✨ Conventional commit format (feat, fix, chore, docs, etc.)
  📁 Smart file type detection
  🔍 Content analysis for change type detection
  📊 File statistics display
  🎯 Intelligent message generation
  📄 Detailed commit descriptions with file listings
  💬 Custom message support with auto descriptions

Supported commit types:
  feat     - New features
  feat!    - Breaking changes
  fix      - Bug fixes
  docs     - Documentation
  style    - Code styling
  refactor - Code refactoring
  perf     - Performance improvements
  test     - Testing
  chore    - Maintenance
  ci       - CI/CD changes
  `);
  process.exit(0);
}

if (args.includes("--dry-run")) {
  const changes = await getStagedChanges();
  if (changes.files.length > 0) {
    const message = generateCommitMessage(changes);
    const description = generateCommitDescription(changes);
    console.log(`Generated message: "${message}"`);
    if (description) {
      console.log(`Generated description:\n${description}`);
    }
  } else {
    console.log("No staged changes found");
  }
} else if (args.includes("--auto")) {
  // Auto mode - no confirmation
  const changes = await getStagedChanges();
  if (changes.files.length === 0) {
    await $`git add .`.quiet();
    const newChanges = await getStagedChanges();
    if (newChanges.files.length > 0) {
      const message = generateCommitMessage(newChanges);
      const description = generateCommitDescription(newChanges);
      const fullCommitMessage = description
        ? `${message}\n\n${description}`
        : message;

      await $`git commit -m ${fullCommitMessage}`;

      console.log(`✅ Auto-committed: "${message}"`);
    }
  } else {
    const message = generateCommitMessage(changes);
    const description = generateCommitDescription(changes);
    const fullCommitMessage = description
      ? `${message}\n\n${description}`
      : message;

    await $`git commit -m ${fullCommitMessage}`;

    console.log(`✅ Auto-committed: "${message}"`);
  }
} else {
  // Interactive mode (default)
  await autoCommit();
}
