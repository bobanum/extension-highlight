# Code Highlight Evaluator

A VS Code extension that highlights code elements based on a JSON configuration file for student evaluation.

## Features

- **Pattern-based highlighting**: Define regex patterns to highlight specific code elements
- **File-specific rules**: Apply different rules to different file types
- **Dynamic rule addition**: Add new rules through the command palette
- **Reference support**: Reuse decoration styles across different rules
- **Auto-reload**: Configuration changes are automatically detected and applied

## Configuration

Create a `highlight-config.json` file in the root of your workspace with the following structure:

```json
{
  "file_js_global": {
    "extension": ".js|.ts",
    "pattern": ".*",
    "exclude": ["node_modules/.*", "dist/.*"],
    "directory": "src/.*",
    "depth": 3,
    "rules": {
      "conditionals": {
        "name": "Conditionals",
        "pattern": "^(\\s*)(if|else if|else|switch)\\b(.*)$",
        "flags": "gm",
        "decoration": {
          "backgroundColor": "rgba(255,0,0,0.3)",
          "border": "1px solid red",
          "borderRadius": "4px"
        }
      }
    }
  }
}
```

### Configuration Properties

- `extension`: File extensions to match (e.g., ".js|.ts")
- `pattern`: Regex pattern for filename matching
- `exclude`: Array of regex patterns for paths to exclude
- `directory`: Regex pattern for directory matching
- `depth`: Maximum directory depth from workspace root
- `rules`: Object containing highlight rules

### Rule Properties

- `name`: Display name for the rule
- `pattern`: Regex pattern to match in file content
- `flags`: Regex flags (e.g., "gm" for global and multiline)
- `decoration`: Style properties or reference to another rule

### Decoration Properties

- `backgroundColor`: Background color (e.g., "rgba(255,0,0,0.3)")
- `border`: Border style (e.g., "1px solid red")
- `borderRadius`: Border radius (e.g., "4px")
- `color`: Text color
- `outline`: Outline style
- `outlineColor`: Outline color
- `outlineStyle`: Outline style type
- `outlineWidth`: Outline width

### Reference Support

You can reference other rules or decorations using paths:

```json
{
  "file_js_index": {
    "pattern": "index.js",
    "rules": {
      "conditionals": "file_js_global/rules/conditionals"
    }
  }
}
```

## Commands

- **Reload Highlight Configuration**: Manually reload the configuration file
- **Add New Highlight Rule**: Interactively add a new rule through prompts

## Usage

1. Install the extension
2. Open a workspace folder
3. Create or edit `highlight-config.json` in the workspace root
4. Open files matching your configuration patterns
5. See highlights applied automatically

## Development

To run the extension in development mode:

1. Install dependencies: `npm install`
2. Press F5 to open a new VS Code window with the extension loaded
3. Open a workspace with a `highlight-config.json` file
4. Make changes and reload the extension window

## License

MIT
