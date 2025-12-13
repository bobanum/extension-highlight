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

    public async showAddRuleForm(fileConfigKey?: string) {
        const editor = vscode.window.activeTextEditor;
        let defaultPattern = '';
        let defaultRuleKey = '';
        let defaultFileKey = fileConfigKey || 'new_config';
        
        if (editor) {
            const selection = editor.selection;
            if (!selection.isEmpty) {
                const selectedText = editor.document.getText(selection);
                defaultPattern = selectedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                defaultRuleKey = SlugGenerator.slugifySelection(selectedText);
            }
            
            if (!fileConfigKey) {
                const ext = editor.document.fileName.split('.').pop() || '';
                defaultFileKey = `file_${ext}_custom`;
            }
        }

        const decoration = ColorGenerator.generateRandomDecoration();
        
        this.createPanel('Add New Rule', {
            mode: 'add',
            fileConfigKey: defaultFileKey,
            ruleKey: defaultRuleKey || 'new_rule',
            name: '',
            pattern: defaultPattern,
            flags: 'gm',
            backgroundColor: decoration.backgroundColor || '',
            border: decoration.border || '',
            borderRadius: decoration.borderRadius || '4px',
            enabled: true
        });
    }

    public async showEditRuleForm(fileConfigKey: string, ruleKey: string) {
        const config = this.configManager.getConfig();
        if (!config || !config[fileConfigKey]) {
            vscode.window.showErrorMessage('Configuration not found');
            return;
        }

        const rule = config[fileConfigKey].rules[ruleKey];
        if (!rule || typeof rule === 'string') {
            vscode.window.showErrorMessage('Cannot edit referenced rules');
            return;
        }

        const decoration = typeof rule.decoration === 'string' 
            ? {} 
            : rule.decoration;

        this.createPanel('Edit Rule', {
            mode: 'edit',
            fileConfigKey,
            ruleKey,
            name: rule.name,
            pattern: Array.isArray(rule.pattern) ? rule.pattern.join('\n') : rule.pattern,
            flags: rule.flags || 'gm',
            backgroundColor: decoration.backgroundColor || '',
            border: decoration.border || '',
            borderRadius: decoration.borderRadius || '4px',
            enabled: rule.enabled !== false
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
        const pattern = data.pattern.includes('\n') 
            ? data.pattern.split('\n').filter((p: string) => p.trim())
            : data.pattern;

        const decoration = {
            backgroundColor: data.backgroundColor,
            border: data.border,
            borderRadius: data.borderRadius
        };

        try {
            if (data.mode === 'add') {
                await this.configManager.addRule(
                    data.fileConfigKey,
                    data.ruleKey,
                    data.name,
                    pattern,
                    data.flags,
                    decoration
                );
                vscode.window.showInformationMessage(`Rule "${data.name}" added successfully!`);
            } else {
                await this.configManager.updateRule(
                    data.fileConfigKey,
                    data.ruleKey,
                    data.name,
                    pattern,
                    data.flags,
                    decoration
                );
                vscode.window.showInformationMessage(`Rule "${data.name}" updated successfully!`);
            }
            
            this.panel?.dispose();
            this.onSave();
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to save rule: ${error}`);
        }
    }

    private getWebviewContent(data: any): string {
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
        .form-group {
            margin-bottom: 20px;
        }
        label {
            display: block;
            margin-bottom: 5px;
            font-weight: bold;
        }
        input[type="text"],
        textarea {
            width: 100%;
            padding: 8px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 2px;
            box-sizing: border-box;
        }
        input[type="text"]:focus,
        textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        textarea {
            min-height: 100px;
            font-family: var(--vscode-editor-font-family);
            font-size: var(--vscode-editor-font-size);
        }
        .color-input-group {
            display: flex;
            gap: 10px;
            align-items: center;
        }
        .color-input-group input[type="text"] {
            flex: 1;
        }
        input[type="color"] {
            width: 50px;
            height: 34px;
            border: none;
            cursor: pointer;
        }
        .button-group {
            display: flex;
            gap: 10px;
            margin-top: 30px;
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
        .preview {
            margin-top: 20px;
            padding: 15px;
            border: 1px solid var(--vscode-panel-border);
            border-radius: 2px;
        }
        .preview-text {
            display: inline-block;
            padding: 4px 8px;
        }
        .help-text {
            font-size: 0.9em;
            color: var(--vscode-descriptionForeground);
            margin-top: 5px;
        }
    </style>
</head>
<body>
    <h2>${data.mode === 'add' ? 'Add New' : 'Edit'} Highlight Rule</h2>
    
    <form id="ruleForm">
        <div class="form-group">
            <label for="fileConfigKey">File Configuration Key</label>
            <input type="text" id="fileConfigKey" value="${data.fileConfigKey}" ${data.mode === 'edit' ? 'readonly' : ''} required>
            <div class="help-text">Identifier for the file configuration group</div>
        </div>

        <div class="form-group">
            <label for="ruleKey">Rule Key</label>
            <input type="text" id="ruleKey" value="${data.ruleKey}" ${data.mode === 'edit' ? 'readonly' : ''} required pattern="[a-z0-9_]+">
            <div class="help-text">Unique identifier for this rule (lowercase, numbers, underscores only)</div>
        </div>

        <div class="form-group">
            <label for="name">Rule Name</label>
            <input type="text" id="name" value="${data.name}" placeholder="Display name for this rule" required>
        </div>

        <div class="form-group">
            <label for="pattern">Pattern (Regex)</label>
            <textarea id="pattern" placeholder="Enter regex pattern (one per line for multiple patterns)" required>${data.pattern}</textarea>
            <div class="help-text">Use capturing groups () to highlight only specific parts</div>
        </div>

        <div class="form-group">
            <label for="flags">Regex Flags</label>
            <input type="text" id="flags" value="${data.flags}" placeholder="gm" pattern="[gimsuvy]*">
            <div class="help-text">Common: g (global), m (multiline), i (case-insensitive)</div>
        </div>

        <h3>Decoration Style</h3>

        <div class="form-group">
            <label for="backgroundColor">Background Color</label>
            <div class="color-input-group">
                <input type="text" id="backgroundColor" value="${data.backgroundColor}" placeholder="rgba(255,0,0,0.3)">
                <input type="color" id="bgColorPicker" value="#ff0000">
            </div>
        </div>

        <div class="form-group">
            <label for="border">Border</label>
            <input type="text" id="border" value="${data.border}" placeholder="1px solid red">
        </div>

        <div class="form-group">
            <label for="borderRadius">Border Radius</label>
            <input type="text" id="borderRadius" value="${data.borderRadius}" placeholder="4px">
        </div>

        <div class="preview">
            <h4>Preview</h4>
            <div class="preview-text" id="previewText">Sample highlighted text</div>
        </div>

        <div class="button-group">
            <button type="submit">Save Rule</button>
            <button type="button" class="secondary" id="randomColorBtn">Random Colors</button>
            <button type="button" class="secondary" id="cancelBtn">Cancel</button>
        </div>
    </form>

    <script>
        const vscode = acquireVsCodeApi();
        const form = document.getElementById('ruleForm');
        const preview = document.getElementById('previewText');
        
        // Update preview
        function updatePreview() {
            const bg = document.getElementById('backgroundColor').value;
            const border = document.getElementById('border').value;
            const borderRadius = document.getElementById('borderRadius').value;
            
            preview.style.backgroundColor = bg;
            preview.style.border = border;
            preview.style.borderRadius = borderRadius;
        }

        // Sync color picker with text input
        document.getElementById('bgColorPicker').addEventListener('input', (e) => {
            const hex = e.target.value;
            const rgba = hexToRgba(hex, 0.3);
            document.getElementById('backgroundColor').value = rgba;
            updatePreview();
        });

        // Update preview on input
        ['backgroundColor', 'border', 'borderRadius'].forEach(id => {
            document.getElementById(id).addEventListener('input', updatePreview);
        });

        // Convert hex to rgba
        function hexToRgba(hex, alpha) {
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            return \`rgba(\${r},\${g},\${b},\${alpha})\`;
        }

        // Form submission
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const formData = {
                mode: '${data.mode}',
                fileConfigKey: document.getElementById('fileConfigKey').value,
                ruleKey: document.getElementById('ruleKey').value,
                name: document.getElementById('name').value,
                pattern: document.getElementById('pattern').value,
                flags: document.getElementById('flags').value,
                backgroundColor: document.getElementById('backgroundColor').value,
                border: document.getElementById('border').value,
                borderRadius: document.getElementById('borderRadius').value
            };

            vscode.postMessage({
                command: 'save',
                data: formData
            });
        });

        // Random color button
        document.getElementById('randomColorBtn').addEventListener('click', () => {
            vscode.postMessage({ command: 'randomColor' });
        });

        // Cancel button
        document.getElementById('cancelBtn').addEventListener('click', () => {
            vscode.postMessage({ command: 'cancel' });
        });

        // Listen for color updates from extension
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'updateColors') {
                document.getElementById('backgroundColor').value = message.colors.backgroundColor || '';
                document.getElementById('border').value = message.colors.border || '';
                document.getElementById('borderRadius').value = message.colors.borderRadius || '4px';
                updatePreview();
            }
        });

        // Initial preview
        updatePreview();
    </script>
</body>
</html>`;
    }

    public dispose() {
        this.panel?.dispose();
    }
}
