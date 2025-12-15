import * as vscode from 'vscode';
import { ConfigManager } from './configManager';
import { ColorGenerator } from './colorGenerator';
import { SlugGenerator } from './slugGenerator';

export class RuleFormProvider {
    private panel: vscode.WebviewPanel | undefined;

    constructor(
        private context: vscode.ExtensionContext,
        private configManager: ConfigManager,
        private onSave: () => void
    ) {}

    public async showAddRuleForm() {
        const editor = vscode.window.activeTextEditor;
        let defaultPattern = '';
        let defaultRuleKey = '';
        let defaultFilePattern = '';
        
        if (editor) {
            const selection = editor.selection;
            if (!selection.isEmpty) {
                const selectedText = editor.document.getText(selection);
                defaultPattern = selectedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                defaultRuleKey = SlugGenerator.slugifySelection(selectedText);
            }
        }

        const config = this.configManager.getConfig();
        
        // Get file pattern keys from top-level rules
        const filePatterns = config?.rules ? Object.keys(config.rules) : [];
        
        // Get available decoration references by scanning all rules
        const decorations = this.extractDecorationReferences(config);
        
        if (filePatterns.length > 0) {
            defaultFilePattern = filePatterns[0];
        }

        const ruleJson = {
            name: '',
            file_pattern: defaultFilePattern || '',
            pattern: defaultPattern || '.',
            flags: 'gm',
            decoration: decorations.length > 0 ? decorations[0] : '',
            enabled: true
        };
        
        this.createPanel('Add New Rule', {
            mode: 'add',
            ruleKey: defaultRuleKey || 'new_rule',
            ruleJson: JSON.stringify(ruleJson, null, 2),
            filePatterns,
            decorations
        });
    }

    public async showEditRuleForm(ruleKey: string) {
        const config = this.configManager.getConfig();
        if (!config || !config.rules || !config.rules[ruleKey]) {
            vscode.window.showErrorMessage('Rule not found');
            return;
        }

        const rule = config.rules[ruleKey];
        
        // Get file pattern keys from top-level rules
        const filePatterns = config?.rules ? Object.keys(config.rules) : [];
        
        // Get available decoration references
        const decorations = this.extractDecorationReferences(config);

        // Convert pattern array to newline-separated string for display
        const patternStr = Array.isArray(rule.pattern) 
            ? rule.pattern.join('\n') 
            : rule.pattern;

        // Convert decoration - keep objects as objects, strings as strings
        let decoration = rule.decoration;
        if (typeof decoration === 'object') {
            decoration = JSON.stringify(decoration);
        }

        const ruleJson = {
            name: rule.name,
            file_pattern: rule.file_pattern,
            pattern: patternStr,
            flags: rule.flags || '',
            decoration: decoration,
            enabled: rule.enabled !== false
        };

        this.createPanel('Edit Rule', {
            mode: 'edit',
            ruleKey,
            ruleJson: JSON.stringify(ruleJson, null, 2),
            filePatterns,
            decorations
        });
    }

    private createPanel(title: string, data: any) {
        if (this.panel) {
            this.panel.reveal(vscode.ViewColumn.One);
        } else {
            this.panel = vscode.window.createWebviewPanel(
                'ruleForm',
                title,
                vscode.ViewColumn.One,
                {
                    enableScripts: true,
                    retainContextWhenHidden: true,
                    localResourceRoots: [this.context.extensionUri]
                }
            );

            this.panel.onDidDispose(() => {
                this.panel = undefined;
            });

            this.panel.webview.onDidReceiveMessage(
                async message => {
                    switch (message.command) {
                        case 'save':
                            await this.handleSave(message.data);
                            break;
                        case 'cancel':
                            this.panel?.dispose();
                            break;
                        case 'randomColor':
                            const newColor = ColorGenerator.generateRandomDecoration();
                            this.panel?.webview.postMessage({
                                command: 'updateColors',
                                colors: newColor
                            });
                            break;
                    }
                }
            );
        }

        this.panel.webview.html = this.getWebviewContent(data);
    }

    private async handleSave(data: any) {
        try {
            const ruleJson = JSON.parse(data.ruleJson);
            
            // Validate required fields
            if (!ruleJson.name || !ruleJson.file_pattern || !ruleJson.pattern || !ruleJson.decoration) {
                vscode.window.showErrorMessage('Please fill in all required fields');
                return;
            }

            // Parse pattern - handle multi-line input
            let pattern = ruleJson.pattern;
            if (typeof pattern === 'string') {
                // Split by newlines and filter empty lines
                const lines = pattern.split('\n').map((p: string) => p.trim()).filter((p: string) => p);
                // If multiple patterns, keep as array; if one, convert to string
                pattern = lines.length > 1 ? lines : lines[0] || '.';
            }

            // Default flags to 'gm' if empty
            const flags = ruleJson.flags || 'gm';

            try {
                if (data.mode === 'add') {
                    await this.configManager.addRule(
                        data.ruleKey,
                        ruleJson.name,
                        ruleJson.file_pattern,
                        pattern,
                        flags,
                        ruleJson.decoration
                    );
                    vscode.window.showInformationMessage(`Rule "${ruleJson.name}" added successfully!`);
                } else {
                    await this.configManager.updateRule(
                        data.ruleKey,
                        ruleJson.name,
                        ruleJson.file_pattern,
                        pattern,
                        flags,
                        ruleJson.decoration
                    );
                    vscode.window.showInformationMessage(`Rule "${ruleJson.name}" updated successfully!`);
                }
                
                this.panel?.dispose();
                this.onSave();
            } catch (saveError) {
                vscode.window.showErrorMessage(`Failed to save rule: ${saveError}`);
            }
        } catch (parseError) {
            vscode.window.showErrorMessage(`Invalid JSON: ${parseError}`);
        }
    }

    private getWebviewContent(data: any): string {
        const ruleData = typeof data.ruleJson === 'string' ? JSON.parse(data.ruleJson) : data.ruleJson;
        const filePatternOptions = data.filePatterns.map((f: string) => `<option value="${f}">${f}</option>`).join('');
        const decorationOptions = data.decorations.map((d: string) => `<option value="${d}">${d}</option>`).join('');

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${data.mode === 'add' ? 'Add' : 'Edit'} Rule</title>
    <style>
        body {
            padding: 20px;
            color: var(--vscode-foreground);
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            display: grid;
            grid-template-columns: auto 1fr;
        }
        h2 { 
            margin-top: 0; 
            grid-column: 1/-1;
        }
        .form-group {
            margin-bottom: 15px;
            display: grid;
            grid-template-columns: subgrid;
            grid-column: 1/-1;
        }
        label {
            margin-bottom: 5px;
            font-weight: 500;
            grid-row-end: span 2;
        }
        input, select, textarea {
            padding: 8px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-foreground);
            border-radius: 2px;
            font-family: inherit;
            font-size: inherit;
        }
        input:focus, select:focus, textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        input[type="range"] {
            padding: 0;
        }
        textarea {
            resize: vertical;
            min-height: 100px;
        }
        .help-text {
            font-size: 0.85em;
            color: var(--vscode-descriptionForeground);
            margin-top: 3px;
        }
        .buttons {
            display: flex;
            gap: 10px;
            justify-content: flex-end;
            margin-top: 20px;
            grid-column: 1/-1;
            position: sticky;
            bottom: 10px;
            background: var(--vscode-editor-background);
        }
        button {
            padding: 8px 16px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 2px;
            cursor: pointer;
        }
        button:hover {
            background: var(--vscode-button-hoverBackground);
        }
        button.secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .error {
            color: var(--vscode-errorForeground);
            background: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
            padding: 8px;
            border-radius: 2px;
            margin-bottom: 15px;
            display: none;
        }
        #decoration-preview {
            margin-top: 10px;
            padding: 5px 10px;
            border-radius: var(--border-radius);
            background-color: var(--background-color);
            color: var(--foreground-color);
            font-weight: 600;
            display: inline-block;
        }
        fieldset {
            border: 1px solid var(--vscode-input-foreground);
            padding: 10px;
            margin-bottom: 15px;
            border-radius: 2px;
            grid-column: 1/-1;
            display: grid;
            grid-template-columns: inherit;
            gap: inherit;
        }
        legend {
            padding: 0 5px;
            font-weight: 500;
            font-size: 1.2em;
        }
    </style>
</head>
<body>
    <h2>${data.mode === 'add' ? 'Add New' : 'Edit'} Rule</h2>
    <div id="error" class="error"></div>

    <div class="form-group">
        <label for="ruleKey">Rule Key *</label>
        <input type="text" id="ruleKey" placeholder="e.g., my_rule" ${data.mode === 'edit' ? 'readonly' : ''}>
        <div class="help-text">Unique identifier</div>
    </div>

    <div class="form-group">
        <label for="filePattern">File Pattern *</label>
        <select id="filePattern" required>
            <option value="">-- Select file pattern --</option>
            ${filePatternOptions}
        </select>
        <div class="help-text">File pattern key to apply this rule to</div>
    </div>

    <div class="form-group">
        <label for="pattern">Pattern(s) *</label>
        <textarea id="pattern" placeholder="Enter regex patterns (one per line)"></textarea>
        <div class="help-text">Regex patterns to match. Multiple patterns will be saved as array.</div>
    </div>

    <div class="form-group">
        <label for="decoration">Decoration *</label>
        <select id="decoration">
            <option value="">-- Select decoration --</option>
            ${decorationOptions}
            <option value="_create_">-- Create decoration --</option>
        </select>
        <div class="help-text">Select a decoration style to apply</div>
    </div>

    <fieldset id="createDecorationGroup" style="display: grid;">
    <legend>Create Decoration</legend>
    <div class="form-group">
        <label for="decorationName">Decoration Name</label>
        <input type="text" id="decorationName" placeholder="e.g., My Decoration" />
        <div class="help-text">The name of the decoration</div>
    </div>
    <div class="form-group">
        <label for="hue">Decoration Hue</label>
        <input type="range" id="hue" min="0" max="360" step="15" />
        <div class="help-text">The hue of the decoration (0-360 degrees)</div>
    </div>
    <div class="form-group">
        <label for="saturation">Decoration Saturation</label>
        <input type="range" id="saturation" min="50" max="100" step="5" />
        <div class="help-text">The saturation of the decoration (0-100%)</div>
    </div>
    <div class="form-group">
        <label for="background-color">Background Color</label>
        <input type="text" id="background-color" value="hsl(var(--hue), 98%, 50%, 0.3)" />
        <div class="help-text">The background color of the decoration</div>
    </div>
    <div class="form-group">
        <label for="border-color">Border Color</label>
        <input type="text" id="border-color" value="hsl(var(--hue), var(--saturation), 50%)" />
        <div class="help-text">The border color of the decoration</div>
    </div>
    <div class="form-group">
        <label for="border-radius">Border Radius</label>
        <input type="range" id="border-radius" min="0" max="10" step="1" />
        <div class="help-text">The border radius of the decoration (0-10 pixels)</div>
    </div>
    <div class="buttons">
        <span id="decoration-preview">Sample</span>
        <button type="button" class="secondary" id="cancel-decoration">Cancel</button>
        <button type="button" id="create-decoration">Create</button>
    </div>
    </fieldset>
    
    <div class="buttons">
        <button type="button" class="secondary" id="cancel">Cancel</button>
        <button type="button" id="save">Save</button>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const rule = ${JSON.stringify(ruleData)};

        // Populate form
        document.getElementById('ruleKey').value = rule.ruleKey || '${data.ruleKey || ''}';
        document.getElementById('filePattern').value = rule.file_pattern || '';
        document.getElementById('pattern').value = Array.isArray(rule.pattern) ? rule.pattern.join('\\n') : (rule.pattern || '');
        
        // Handle decoration - set dropdown value or show custom decoration area
        if (rule.decoration) {
            if (typeof rule.decoration === 'string') {
                document.getElementById('decoration').value = rule.decoration;
            } else {
                // Custom decoration object
                document.getElementById('useCustomDecoration').checked = true;
                document.getElementById('customDecoration').style.display = '';
                document.getElementById('customDecoration').value = JSON.stringify(rule.decoration, null, 2);
                document.getElementById('createDecorationGroup').style.display = '';
            }
        }

        // Handle decoration dropdown change
        document.getElementById('decoration').addEventListener('change', (e) => {
            if (e.target.value === '_create_') {
                document.getElementById('createDecorationGroup').style.display = '';
                document.getElementById('useCustomDecoration').checked = true;
                document.getElementById('customDecoration').style.display = '';
                document.getElementById('customDecoration').focus();
            } else {
                document.getElementById('createDecorationGroup').style.display = 'none';
                document.getElementById('useCustomDecoration').checked = false;
                document.getElementById('customDecoration').style.display = 'none';
            }
        });

        // Toggle custom decoration input
        document.getElementById('useCustomDecoration').addEventListener('change', (e) => {
            document.getElementById('customDecoration').style.display = e.target.checked ? 'block' : 'none';
        });

        document.getElementById('cancel').addEventListener('click', () => {
            vscode.postMessage({ command: 'cancel' });
        });

        document.getElementById('save').addEventListener('click', () => {
            const error = document.getElementById('error');
            error.style.display = 'none';

            const ruleKey = document.getElementById('ruleKey').value.trim();
            const filePattern = document.getElementById('filePattern').value.trim();
            const patternText = document.getElementById('pattern').value.trim();
            const useCustomDecoration = document.getElementById('useCustomDecoration').checked;
            let decoration;

            if (useCustomDecoration) {
                const customText = document.getElementById('customDecoration').value.trim();
                if (!customText) {
                    error.textContent = 'Please enter custom decoration JSON';
                    error.style.display = 'block';
                    return;
                }
                try {
                    decoration = JSON.parse(customText);
                } catch (e) {
                    error.textContent = 'Invalid JSON in custom decoration: ' + e.message;
                    error.style.display = 'block';
                    return;
                }
            } else {
                const decorationValue = document.getElementById('decoration').value;
                if (!decorationValue) {
                    error.textContent = 'Please select or create a decoration';
                    error.style.display = 'block';
                    return;
                }
                decoration = decorationValue;
            }

            if (!ruleKey) {
                error.textContent = 'Please enter a rule key';
                error.style.display = 'block';
                return;
            }
            if (!filePattern) {
                error.textContent = 'Please select a file pattern';
                error.style.display = 'block';
                return;
            }
            if (!patternText) {
                error.textContent = 'Please enter at least one pattern';
                error.style.display = 'block';
                return;
            }


            // Parse patterns
            const patterns = patternText.split('\\n').map(p => p.trim()).filter(p => p);
            const finalPattern = patterns.length > 1 ? patterns : patterns[0];

            const result = {
                file_pattern: filePattern,
                pattern: finalPattern,
                flags: 'gm',
                decoration: decoration
            };

            vscode.postMessage({
                command: 'save',
                data: {
                    mode: '${data.mode}',
                    ruleKey: ruleKey,
                    ruleJson: JSON.stringify(result)
                }
            });
        });
    </script>
</body>
</html>`;
    }

    private extractDecorationReferences(config: any): string[] {
        const decorations = new Set<string>();
        
        if (!config || !config.rules) return [];
        
        // Scan all rules and collect string decoration references
        for (const ruleKey in config.rules) {
            const rule = config.rules[ruleKey];
            if (rule && rule.decoration && typeof rule.decoration === 'string') {
                decorations.add(rule.decoration);
            }
        }
        
        return Array.from(decorations).sort();
    }

    public dispose() {
        this.panel?.dispose();
    }
}
