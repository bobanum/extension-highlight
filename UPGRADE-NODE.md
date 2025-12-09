# Node.js Upgrade Guide

## Quick Install Node.js 20 LTS (Recommended)

### Option 1: Download and Install
1. Go to: https://nodejs.org/
2. Download the **LTS version** (20.x)
3. Run the installer
4. Restart VS Code after installation

### Option 2: Use Chocolatey (if installed)
```bash
choco upgrade nodejs-lts -y
```

### Option 3: Use Winget (Windows 11 or Windows 10 with App Installer)
```bash
winget install OpenJS.NodeJS.LTS
```

## After Installing Node 20

1. Close and reopen your terminal
2. Verify the version:
   ```bash
   node --version
   ```
   Should show v20.x.x

3. Then package the extension:
   ```bash
   cd /c/Users/bo_ba/github/github_bobanum/extension-highlight
   npx @vscode/vsce package
   ```

This will create a `.vsix` file that you can install in any VS Code window!
