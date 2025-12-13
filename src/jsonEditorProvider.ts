import * as vscode from 'vscode';
import { ConfigManager } from './configManager';

export class JsonEditorProvider {
    private panel: vscode.WebviewPanel | undefined;

    constructor(
        private context: vscode.ExtensionContext,
        private configManager: ConfigManager,
        private onUpdate: () => void
    ) {}

    public async showJsonEditor(fileKey: string, ruleKey: string): Promise<void> {
        const config = this.configManager.getConfig();
        if (!config || !config[fileKey]) {
            return;
        }

        const rule = config[fileKey].rules[ruleKey];
        if (!rule || typeof rule === 'string') {
            return;
        }

        // Create or show panel
        if (this.panel) {
            this.panel.reveal(vscode.ViewColumn.One);
        } else {
            this.panel = vscode.window.createWebviewPanel(
                'jsonEditor',
                `Edit JSON: ${rule.name || ruleKey}`,
                vscode.ViewColumn.One,
                {
                    enableScripts: true,
                    retainContextWhenHidden: true
                }
            );

            this.panel.onDidDispose(() => {
                this.panel = undefined;
            });
        }

        // Update title
        this.panel.title = `Edit JSON: ${rule.name || ruleKey}`;

        // Set HTML content
        this.panel.webview.html = this.getHtmlContent(rule, fileKey, ruleKey);

        // Handle messages from webview
        this.panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'save':
                        await this.saveRule(fileKey, ruleKey, message.json);
                        break;
                    case 'cancel':
                        this.panel?.dispose();
                        break;
                }
            }
        );
    }

    private async saveRule(fileKey: string, ruleKey: string, jsonString: string): Promise<void> {
        try {
            const updatedRule = JSON.parse(jsonString);
            
            this.configManager.updateRule(
                fileKey,
                ruleKey,
                updatedRule.name,
                updatedRule.pattern,
                updatedRule.flags || 'gm',
                typeof updatedRule.decoration === 'string' ? {} : updatedRule.decoration
            );

            this.onUpdate();
            vscode.window.showInformationMessage('Rule updated from JSON');
            this.panel?.dispose();
        } catch (e: any) {
            vscode.window.showErrorMessage(`Failed to save rule: ${e.message}`);
        }
    }

    private getHtmlContent(rule: any, fileKey: string, ruleKey: string): string {
        const ruleJSON = JSON.stringify(rule, null, 2);
        
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Edit Rule JSON</title>
    <style>
        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }
        body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
        }
        h1 {
            font-size: 20px;
            margin-bottom: 20px;
            color: var(--vscode-foreground);
        }
        .editor-container {
            margin-bottom: 20px;
        }
        textarea {
            width: 100%;
            min-height: 400px;
            font-family: 'Consolas', 'Courier New', monospace;
            font-size: 14px;
            padding: 12px;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            resize: vertical;
        }
        textarea:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        .error-message {
            color: var(--vscode-errorForeground);
            background-color: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
            padding: 8px 12px;
            border-radius: 4px;
            margin-top: 10px;
            display: none;
        }
        .error-message.visible {
            display: block;
        }
        .success-message {
            color: var(--vscode-foreground);
            background-color: var(--vscode-inputValidation-infoBackground);
            border: 1px solid var(--vscode-inputValidation-infoBorder);
            padding: 8px 12px;
            border-radius: 4px;
            margin-top: 10px;
            display: none;
        }
        .success-message.visible {
            display: block;
        }
        .button-group {
            display: flex;
            gap: 10px;
            margin-top: 20px;
        }
        button {
            padding: 8px 16px;
            font-size: 14px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-family: var(--vscode-font-family);
        }
        .btn-primary {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        .btn-primary:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        .btn-secondary {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-secondary:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
        .btn-format {
            background-color: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        .btn-format:hover {
            background-color: var(--vscode-button-secondaryHoverBackground);
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Edit Rule JSON: ${this.escapeHtml(rule.name || ruleKey)}</h1>
        
        <div class="editor-container">
            <textarea id="jsonEditor" spellcheck="false">${this.escapeHtml(ruleJSON)}</textarea>
            <div id="errorMessage" class="error-message"></div>
            <div id="successMessage" class="success-message"></div>
        </div>

        <div class="button-group">
            <button id="formatBtn" class="btn-format">Format JSON</button>
            <button id="saveBtn" class="btn-primary">Save</button>
            <button id="cancelBtn" class="btn-secondary">Cancel</button>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const jsonEditor = document.getElementById('jsonEditor');
        const errorMessage = document.getElementById('errorMessage');
        const successMessage = document.getElementById('successMessage');
        const saveBtn = document.getElementById('saveBtn');
        const cancelBtn = document.getElementById('cancelBtn');
        const formatBtn = document.getElementById('formatBtn');

        let isValid = true;

        function validateJSON() {
            const value = jsonEditor.value;
            try {
                JSON.parse(value);
                errorMessage.textContent = '';
                errorMessage.classList.remove('visible');
                successMessage.textContent = 'Valid JSON ✓';
                successMessage.classList.add('visible');
                isValid = true;
                saveBtn.disabled = false;
                return true;
            } catch (e) {
                errorMessage.textContent = 'Invalid JSON: ' + e.message;
                errorMessage.classList.add('visible');
                successMessage.classList.remove('visible');
                isValid = false;
                saveBtn.disabled = true;
                return false;
            }
        }

        function formatJSON() {
            try {
                const parsed = JSON.parse(jsonEditor.value);
                jsonEditor.value = JSON.stringify(parsed, null, 2);
                validateJSON();
            } catch (e) {
                // Validation will show the error
            }
        }

        jsonEditor.addEventListener('input', validateJSON);

        formatBtn.addEventListener('click', formatJSON);

        saveBtn.addEventListener('click', () => {
            if (isValid) {
                vscode.postMessage({
                    command: 'save',
                    json: jsonEditor.value
                });
            }
        });

        cancelBtn.addEventListener('click', () => {
            vscode.postMessage({
                command: 'cancel'
            });
        });

        // Initial validation
        validateJSON();

        // Focus on editor
        jsonEditor.focus();
        jsonEditor.setSelectionRange(0, 0);
    </script>
</body>
</html>`;
    }

    private escapeHtml(text: string): string {
        const div = { textContent: text } as any;
        return div.innerHTML || text.replace(/[&<>"']/g, (m: string) => {
            switch (m) {
                case '&': return '&amp;';
                case '<': return '&lt;';
                case '>': return '&gt;';
                case '"': return '&quot;';
                case "'": return '&#39;';
                default: return m;
            }
        });
    }

    public dispose(): void {
        if (this.panel) {
            this.panel.dispose();
        }
    }
}
