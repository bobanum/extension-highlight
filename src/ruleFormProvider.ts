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
        const filePatterns = config?.file_patterns ? Object.keys(config.file_patterns) : [];
        const decorations = config?.decorations ? Object.keys(config.decorations) : [];
        if (filePatterns.length > 0) {
            defaultFilePattern = filePatterns[0];
        }

        const ruleJson = {
            name: '',
            file_pattern: defaultFilePattern,
            pattern: defaultPattern || '.',
            flags: '',
            decoration: decorations.length > 0 ? decorations[0] : 'custom',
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
        const filePatterns = config?.file_patterns ? Object.keys(config.file_patterns) : [];
        const decorations = config?.decorations ? Object.keys(config.decorations) : [];

        // Convert pattern array to newline-separated string for display
        const patternStr = Array.isArray(rule.pattern) 
            ? rule.pattern.join('\n') 
            : rule.pattern;

        const ruleJson = {
            name: rule.name,
            file_pattern: rule.file_pattern,
            pattern: patternStr,
            flags: rule.flags || '',
            decoration: rule.decoration,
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
        const filePatternOptions = data.filePatterns.map((p: string) => `<option value="${p}">${p}</option>`).join('');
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
        }
        h2 {
            margin-top: 0;
        }
        .form-container {
            display: flex;
            flex-direction: column;
            gap: 15px;
        }
        .form-group {
            display: flex;
            flex-direction: column;
        }
        .form-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
        }
        @media (max-width: 800px) {
            .form-row {
                grid-template-columns: 1fr;
            }
        }
        label {
            margin-bottom: 5px;
            font-weight: 500;
            font-size: 0.95em;
        }
        input[type="text"],
        input[type="checkbox"],
        select,
        textarea {
            padding: 8px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 2px;
            font-family: inherit;
            font-size: inherit;
        }
        input[type="text"]:focus,
        select:focus,
        textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        textarea {
            font-family: var(--vscode-editor-font-family);
            font-size: 0.9em;
            resize: vertical;
        }
        #patternTextarea {
            min-height: 120px;
        }
        #flagsInput {
            max-width: 150px;
        }
        select {
            cursor: pointer;
        }
        .help-text {
            font-size: 0.85em;
            color: var(--vscode-descriptionForeground);
            margin-top: 3px;
        }
        .checkbox-group {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-top: 5px;
        }
        input[type="checkbox"] {
            width: auto;
            padding: 0;
            cursor: pointer;
        }
        .button-group {
            display: flex;
            gap: 10px;
            margin-top: 25px;
            justify-content: flex-end;
        }
        button {
            padding: 8px 16px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 2px;
            cursor: pointer;
            font-size: inherit;
        }
        button:hover {
            background: var(--vscode-button-hoverBackground);
        }
        button.secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        button.secondary:hover {
            background: var(--vscode-button-secondaryHoverBackground);
        }
        .error {
            color: var(--vscode-errorForeground);
            background: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
            padding: 8px;
            border-radius: 2px;
            margin-bottom: 10px;
            display: none;
        }
    </style>
</head>
<body>
    <h2>${data.mode === 'add' ? 'Add New' : 'Edit'} Highlight Rule</h2>
    
    <div id="errorMsg" class="error"></div>
    
    <div class="form-container">
        <div class="form-row">
            <div class="form-group">
                <label for="ruleKey">Rule Key *</label>
                <input type="text" id="ruleKey" value="${data.ruleKey}" ${data.mode === 'edit' ? 'readonly' : ''} placeholder="e.g., my_rule" required>
                <div class="help-text">Unique identifier for this rule</div>
            </div>

            <div class="form-group">
                <label for="name">Rule Name *</label>
                <input type="text" id="name" placeholder="Display name" required>
                <div class="help-text">Human-readable name for the rule</div>
            </div>
        </div>

        <div class="form-row">
            <div class="form-group">
                <label for="filePattern">File Pattern *</label>
                <select id="filePattern" required>
                    <option value="">-- Select file pattern --</option>
                    ${filePatternOptions}
                </select>
                <div class="help-text">Which files this rule applies to</div>
            </div>

            <div class="form-group">
                <label for="decoration">Decoration *</label>
                <select id="decoration" required>
                    <option value="">-- Select decoration --</option>
                    ${decorationOptions}
                    <option value="custom">custom (inline style)</option>
                </select>
                <div class="help-text">Decoration style to apply</div>
            </div>
        </div>

        <div class="form-group">
            <label for="patternTextarea">Pattern(s) *</label>
            <textarea id="patternTextarea" placeholder="Enter one regex pattern per line&#10;e.g.:&#10;^\\s*(if|else)\\b&#10;^\\s*(while)\\b" required></textarea>
            <div class="help-text">Regex patterns (one per line). Multiple patterns create an array.</div>
        </div>

        <div class="form-row">
            <div class="form-group">
                <label for="flagsInput">Regex Flags</label>
                <input type="text" id="flagsInput" placeholder="gm" pattern="[gimsuvy]*">
                <div class="help-text">Optional: g (global), m (multiline), i (case-insensitive). Defaults to 'gm'</div>
            </div>

            <div class="form-group">
                <div class="checkbox-group">
                    <input type="checkbox" id="enabledCheckbox" checked>
                    <label for="enabledCheckbox" style="margin: 0;">Enabled</label>
                </div>
                <div class="help-text">Disable to turn off this rule temporarily</div>
            </div>
        </div>
    </div>

    <div class="button-group">
        <button type="button" class="secondary" id="cancelBtn">Cancel</button>
        <button type="submit" id="saveBtn">Save Rule</button>
    </div>

    <script type="application/json" id="ruleDataScript">${data.ruleJson}</script>
    <script>
        const vscode = acquireVsCodeApi();
        const errorMsg = document.getElementById('errorMsg');
        
        // Form fields
        const ruleKeyInput = document.getElementById('ruleKey');
        const nameInput = document.getElementById('name');
        const filePatternSelect = document.getElementById('filePattern');
        const decorationSelect = document.getElementById('decoration');
        const patternTextarea = document.getElementById('patternTextarea');
        const flagsInput = document.getElementById('flagsInput');
        const enabledCheckbox = document.getElementById('enabledCheckbox');
        
        const saveBtn = document.getElementById('saveBtn');
        const cancelBtn = document.getElementById('cancelBtn');
        
        // Store rule data in window object
        window.ruleData = JSON.parse(document.getElementById('ruleDataScript').textContent);

        function showError(msg) {
            errorMsg.textContent = msg;
            errorMsg.style.display = 'block';
        }

        function hideError() {
            errorMsg.style.display = 'none';
        }

        // Load initial data from ruleJson
        function loadFromJson() {
            try {
                const json = window.ruleData;
                nameInput.value = json.name || '';
                filePatternSelect.value = json.file_pattern || '';
                decorationSelect.value = json.decoration || '';
                
                // Handle pattern - convert array back to newline-separated
                if (Array.isArray(json.pattern)) {
                    patternTextarea.value = json.pattern.join('\n');
                } else {
                    patternTextarea.value = json.pattern || '';
                }
                
                flagsInput.value = json.flags || '';
                enabledCheckbox.checked = json.enabled !== false;
                hideError();
            } catch (e) {
                console.error('Failed to load JSON:', e);
            }
        }

        saveBtn.addEventListener('click', (e) => {
            e.preventDefault();
            hideError();

            // Validate required fields
            if (!nameInput.value.trim()) {
                showError('Please enter a rule name');
                return;
            }
            if (!filePatternSelect.value) {
                showError('Please select a file pattern');
                return;
            }
            if (!patternTextarea.value.trim()) {
                showError('Please enter at least one pattern');
                return;
            }
            if (!decorationSelect.value) {
                showError('Please select a decoration');
                return;
            }

            // Build the rule JSON
            const patterns = patternTextarea.value
                .split('\n')
                .map((p: string) => p.trim())
                .filter((p: string) => p);
            
            const ruleJson = {
                name: nameInput.value,
                file_pattern: filePatternSelect.value,
                pattern: patterns.length > 1 ? patterns : (patterns[0] || '.'),
                flags: flagsInput.value,
                decoration: decorationSelect.value,
                enabled: enabledCheckbox.checked
            };

            vscode.postMessage({
                command: 'save',
                data: {
                    mode: '${data.mode}',
                    ruleKey: ruleKeyInput.value,
                    ruleJson: JSON.stringify(ruleJson)
                }
            });
        });

        cancelBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'cancel' });
        });

        // Load initial data
        loadFromJson();
    </script>
</body>
</html>`;
    }

    public dispose() {
        this.panel?.dispose();
    }
}
