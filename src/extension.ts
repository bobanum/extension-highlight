import * as vscode from 'vscode';
import * as path from 'path';
import { ConfigManager } from './configManager';
import { FileMatcher } from './fileMatcher';
import { HighlightManager } from './highlightManager';
import { HighlightTreeProvider, HighlightItem } from './treeProvider';
import { ColorGenerator } from './colorGenerator';
import { SlugGenerator } from './slugGenerator';

let configManager: ConfigManager;
let highlightManager: HighlightManager;
let fileMatcher: FileMatcher;
let treeProvider: HighlightTreeProvider;
let isHighlightingEnabled: boolean = true;

export function activate(context: vscode.ExtensionContext) {
    console.log('Code Highlight Evaluator is now active');

    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!workspaceRoot) {
        vscode.window.showWarningMessage('No workspace folder found. Code Highlight Evaluator requires a workspace.');
        return;
    }

    // Initialize managers
    configManager = new ConfigManager(workspaceRoot);
    fileMatcher = new FileMatcher();
    highlightManager = new HighlightManager(configManager, fileMatcher, workspaceRoot);
    treeProvider = new HighlightTreeProvider(configManager);

    // Register tree view
    const treeView = vscode.window.createTreeView('codeHighlightEvaluatorView', {
        treeDataProvider: treeProvider
    });
    context.subscriptions.push(treeView);

    // Load configuration
    configManager.loadConfig().then(loaded => {
        if (loaded) {
            vscode.window.showInformationMessage('Highlight configuration loaded');
            updateAllEditors();
        } else {
            vscode.window.showInformationMessage('No highlight configuration found. Created default config file.');
        }
    });

    // Watch for configuration changes
    configManager.watchConfig();
    configManager.onConfigChange(() => {
        vscode.window.showInformationMessage('Highlight configuration reloaded');
        highlightManager.clearAllDecorations();
        updateAllEditors();
    });

    // Update decorations when active editor changes
    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(editor => {
            if (editor) {
                highlightManager.updateDecorations(editor);
            }
        })
    );

    // Update decorations when document changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(event => {
            const editor = vscode.window.activeTextEditor;
            if (editor && event.document === editor.document) {
                highlightManager.updateDecorations(editor);
            }
        })
    );

    // Update decorations when document is opened
    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(() => {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
                highlightManager.updateDecorations(editor);
            }
        })
    );

    // Command to reload configuration
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.reload', async () => {
            await configManager.loadConfig();
            highlightManager.clearAllDecorations();
            updateAllEditors();
            vscode.window.showInformationMessage('Highlight configuration reloaded');
        })
    );

    // Command to add a new rule
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.addRule', async () => {
            await addNewRule();
        })
    );

    // Command to toggle highlighting
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.toggle', async () => {
            isHighlightingEnabled = !isHighlightingEnabled;
            if (isHighlightingEnabled) {
                vscode.window.showInformationMessage('Highlighting enabled');
                updateAllEditors();
            } else {
                vscode.window.showInformationMessage('Highlighting disabled');
                highlightManager.clearAllDecorations();
            }
        })
    );

    // Command to edit a rule
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.editRule', async (item: HighlightItem) => {
            if (!item || !item.parentKey) {
                return;
            }
            await editRule(item.parentKey, item.ruleKey);
        })
    );

    // Command to delete a rule
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.deleteRule', async (item: HighlightItem) => {
            if (!item || !item.parentKey) {
                return;
            }
            const confirm = await vscode.window.showWarningMessage(
                `Delete rule "${item.label}"?`,
                'Delete', 'Cancel'
            );
            if (confirm === 'Delete') {
                await configManager.deleteRule(item.parentKey, item.ruleKey);
                vscode.window.showInformationMessage(`Rule "${item.label}" deleted`);
                treeProvider.refresh();
                updateAllEditors();
            }
        })
    );

    // Command to toggle a rule
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.toggleRule', async (item: HighlightItem) => {
            if (!item || !item.parentKey) {
                return;
            }
            await configManager.toggleRule(item.parentKey, item.ruleKey);
            const newState = item.enabled ? 'disabled' : 'enabled';
            vscode.window.showInformationMessage(`Rule "${item.label}" ${newState}`);
            treeProvider.refresh();
            updateAllEditors();
        })
    );

    // Apply to current editor
    if (vscode.window.activeTextEditor) {
        highlightManager.updateDecorations(vscode.window.activeTextEditor);
    }

    context.subscriptions.push(configManager);
    context.subscriptions.push(highlightManager);
}

async function updateAllEditors(): Promise<void> {
    if (!isHighlightingEnabled) {
        return;
    }
    for (const editor of vscode.window.visibleTextEditors) {
        await highlightManager.updateDecorations(editor);
    }
}

async function addNewRule(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    
    // Auto-fill defaults based on current file
    let defaultFileConfigKey = 'new_rule';
    let defaultPattern = '';
    let defaultDirectory = '';
    let defaultExtension = '';
    
    if (editor) {
        const document = editor.document;
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '';
        const relativePath = path.relative(workspaceRoot, document.fileName);
        const fileExt = path.extname(document.fileName);
        const dirName = path.dirname(relativePath);
        
        // Auto-detect file type for config key
        if (fileExt === '.js' || fileExt === '.ts') {
            defaultFileConfigKey = 'file_js_custom';
            defaultExtension = '.js|.ts';
        } else if (fileExt === '.css') {
            defaultFileConfigKey = 'file_css_custom';
            defaultExtension = '.css';
        } else if (fileExt === '.html') {
            defaultFileConfigKey = 'file_html_custom';
            defaultExtension = '.html';
        } else {
            defaultFileConfigKey = `file${fileExt}_custom`;
            defaultExtension = fileExt;
        }
        
        defaultDirectory = dirName.replace(/\\/g, '/') + '/.*';
        
        // If there's selected text, use it as the pattern
        const selection = editor.selection;
        if (!selection.isEmpty) {
            const selectedText = document.getText(selection);
            // Escape special regex characters
            defaultPattern = selectedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }
    }

    // Step 1: Get file configuration key
    const fileConfigKey = await vscode.window.showInputBox({
        prompt: 'Enter file configuration key',
        placeHolder: 'file_js_custom',
        value: defaultFileConfigKey
    });

    if (!fileConfigKey) {
        return;
    }

    // Step 2: Get rule key (using slug from selected text)
    let defaultRuleKey = 'rule_' + Date.now();
    if (defaultPattern) {
        defaultRuleKey = SlugGenerator.slugifySelection(defaultPattern);
    }
    
    const ruleKey = await vscode.window.showInputBox({
        prompt: 'Enter rule key (slug from selected text)',
        placeHolder: 'my_rule',
        value: defaultRuleKey
    });

    if (!ruleKey) {
        return;
    }

    // Step 3: Get rule name
    const ruleName = await vscode.window.showInputBox({
        prompt: 'Enter rule display name',
        placeHolder: 'My Rule',
        value: ruleKey.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
    });

    if (!ruleName) {
        return;
    }

    // Step 4: Get pattern
    const pattern = await vscode.window.showInputBox({
        prompt: 'Enter regex pattern (selected text will be used if available)',
        placeHolder: '^(\\s*)(if|else if|else|switch)\\b',
        value: defaultPattern
    });

    if (!pattern) {
        return;
    }

    // Step 5: Get flags
    const flags = await vscode.window.showInputBox({
        prompt: 'Enter regex flags',
        placeHolder: 'gm',
        value: 'gm'
    });

    // Generate random decoration
    const decoration = ColorGenerator.generateRandomDecoration();

    // Ask if user wants to customize the decoration
    const customize = await vscode.window.showQuickPick(['Use random colors', 'Customize colors'], {
        placeHolder: 'Random colors generated. Do you want to customize?'
    });

    if (customize === 'Customize colors') {
        const backgroundColor = await vscode.window.showInputBox({
            prompt: 'Enter background color',
            placeHolder: 'rgba(255,0,0,0.3)',
            value: decoration.backgroundColor
        });

        const border = await vscode.window.showInputBox({
            prompt: 'Enter border style',
            placeHolder: '1px solid red',
            value: decoration.border
        });

        if (backgroundColor) {
            decoration.backgroundColor = backgroundColor;
        }
        if (border) {
            decoration.border = border;
        }
    }

    // Add the rule
    await configManager.addRule(
        fileConfigKey,
        ruleKey,
        ruleName,
        pattern,
        flags || 'gm',
        decoration
    );

    vscode.window.showInformationMessage(`Rule '${ruleName}' added successfully with random colors!`);
    treeProvider.refresh();
    updateAllEditors();
}

async function editRule(fileConfigKey: string, ruleKey: string): Promise<void> {
    const config = configManager.getConfig();
    if (!config || !config[fileConfigKey] || !config[fileConfigKey].rules[ruleKey]) {
        vscode.window.showErrorMessage('Rule not found');
        return;
    }

    const ruleData = config[fileConfigKey].rules[ruleKey];
    if (typeof ruleData === 'string') {
        vscode.window.showWarningMessage('Cannot edit referenced rules');
        return;
    }

    const rule = ruleData;

    // Edit rule name
    const ruleName = await vscode.window.showInputBox({
        prompt: 'Enter rule display name',
        value: rule.name,
        placeHolder: 'My Rule'
    });

    if (!ruleName) {
        return;
    }

    // Edit pattern
    const patternStr = Array.isArray(rule.pattern) ? rule.pattern.join('\n') : rule.pattern;
    const newPattern = await vscode.window.showInputBox({
        prompt: 'Enter regex pattern (use multiple lines for array)',
        value: patternStr,
        placeHolder: '^(\\s*)(if|else if|else|switch)\\b'
    });

    if (!newPattern) {
        return;
    }

    const pattern = newPattern.includes('\n') ? newPattern.split('\n') : newPattern;

    // Edit flags
    const flags = await vscode.window.showInputBox({
        prompt: 'Enter regex flags',
        value: rule.flags || 'gm',
        placeHolder: 'gm'
    });

    // Ask if user wants to change colors
    const changeColors = await vscode.window.showQuickPick(['Keep current colors', 'Change colors', 'Generate random colors'], {
        placeHolder: 'Color options'
    });

    let decoration = typeof rule.decoration === 'string' ? {} : rule.decoration;

    if (changeColors === 'Generate random colors') {
        decoration = ColorGenerator.generateRandomDecoration();
    } else if (changeColors === 'Change colors') {
        const backgroundColor = await vscode.window.showInputBox({
            prompt: 'Enter background color',
            value: decoration.backgroundColor || 'rgba(255,0,0,0.3)',
            placeHolder: 'rgba(255,0,0,0.3)'
        });

        const border = await vscode.window.showInputBox({
            prompt: 'Enter border style',
            value: decoration.border || '1px solid red',
            placeHolder: '1px solid red'
        });

        if (backgroundColor) {
            decoration.backgroundColor = backgroundColor;
        }
        if (border) {
            decoration.border = border;
        }
    }

    // Update the rule
    await configManager.updateRule(
        fileConfigKey,
        ruleKey,
        ruleName,
        pattern,
        flags || 'gm',
        decoration
    );

    vscode.window.showInformationMessage(`Rule '${ruleName}' updated successfully!`);
    treeProvider.refresh();
    updateAllEditors();
}

export function deactivate() {
    if (highlightManager) {
        highlightManager.dispose();
    }
    if (configManager) {
        configManager.dispose();
    }
}
