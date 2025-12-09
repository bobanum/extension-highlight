# Testing Instructions

## To test the extension:

1. **Press F5** in VS Code - this will open a new "Extension Development Host" window
2. In the new window, open the folder: `Nicolas Roy.1` 
3. Open any CSS file (e.g., `css/interface.css`)
4. **Open Developer Tools** in the Extension Development Host window:
   - Press `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (Mac)
   - Type "Developer: Toggle Developer Tools"
   - Click the Console tab
5. Look for log messages starting with `[Extension]`, `[FileMatcher]`, `[HighlightManager]`

## What should happen:

- The `!important` text in CSS files should be highlighted with a blue background
- The `if`, `else`, `switch` keywords in JS files should be highlighted with a red background

## Troubleshooting:

If nothing appears:
1. Check the Console in Developer Tools for error messages
2. Make sure `highlight-config.json` exists in the Nicolas Roy.1 folder
3. Run the command "Reload Highlight Configuration" from the Command Palette
4. Check if the file paths match the patterns in the config

## Current workspace structure:
```
Nicolas Roy.1/
  ├── highlight-config.json (should be here)
  ├── css/
  │   └── interface.css
  └── src/
      └── *.js files
```
