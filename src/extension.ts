import * as vscode from 'vscode';
import * as path from 'path';
import { ConfigManager } from './configManager';
import { FileMatcher } from './fileMatcher';
import { HighlightManager } from './highlightManager';
import { HighlightTreeProvider, HighlightItem } from './treeProvider';
import { ColorGenerator } from './colorGenerator';
import { SlugGenerator } from './slugGenerator';
import { RuleFormProvider } from './ruleFormProvider';
import { JsonEditorProvider } from './jsonEditorProvider';

let configManager: ConfigManager;
let highlightManager: HighlightManager;
let fileMatcher: FileMatcher;
let treeProvider: HighlightTreeProvider;
let ruleFormProvider: RuleFormProvider;
let jsonEditorProvider: JsonEditorProvider;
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
    treeProvider.setHighlightManager(highlightManager);
    ruleFormProvider = new RuleFormProvider(context, configManager, () => {
        treeProvider.refresh();
        updateAllEditors();
    });
    jsonEditorProvider = new JsonEditorProvider(context, configManager, () => {
        treeProvider.refresh();
        updateAllEditors();
    });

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
                highlightManager.updateDecorations(editor).then(() => {
                    treeProvider.refresh();
                });
            }
        })
    );

    // Update decorations when document changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(event => {
            const editor = vscode.window.activeTextEditor;
            if (editor && event.document === editor.document) {
                highlightManager.updateDecorations(editor).then(() => {
                    treeProvider.refresh();
                });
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
            await ruleFormProvider.showAddRuleForm();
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
            await ruleFormProvider.showEditRuleForm(item.parentKey, item.ruleKey);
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

    // Command to edit a field inline
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.editField', async (item: any) => {
            if (!item.parentKey || !item.ownerRuleKey) {return;}
            
            const config = configManager.getConfig();
            if (!config || !config[item.parentKey]) {return;}
            
            const rule = config[item.parentKey].rules[item.ownerRuleKey];
            if (!rule || typeof rule === 'string') {return;}
            
            const fieldName = item.ruleKey;
            let currentValue: string;
            const decoration = typeof rule.decoration === 'string' ? null : rule.decoration;
            
            if (fieldName === 'pattern') {
                currentValue = Array.isArray(rule.pattern) ? rule.pattern.join('\n') : rule.pattern;
            } else if (fieldName === 'flags') {
                currentValue = rule.flags || 'gm';
            } else if (fieldName === 'backgroundColor') {
                currentValue = decoration?.backgroundColor || '';
            } else if (fieldName === 'border') {
                currentValue = decoration?.border || '';
            } else {
                return;
            }
            
            const newValue = await vscode.window.showInputBox({
                prompt: `Edit ${fieldName}`,
                value: currentValue,
                placeHolder: fieldName === 'pattern' ? 'Enter pattern(s), one per line for array' : `Enter ${fieldName}`
            });
            
            if (newValue === undefined) {return;}
            
            // Update the rule
            const updatedRule = { ...rule };
            const updatedDecoration = typeof updatedRule.decoration === 'string' ? {} : { ...updatedRule.decoration };
            
            if (fieldName === 'pattern') {
                const lines = newValue.split('\n').map(l => l.trim()).filter(l => l);
                updatedRule.pattern = lines.length === 1 ? lines[0] : lines;
            } else if (fieldName === 'flags') {
                updatedRule.flags = newValue;
            } else if (fieldName === 'backgroundColor') {
                updatedDecoration.backgroundColor = newValue;
                updatedRule.decoration = updatedDecoration;
            } else if (fieldName === 'border') {
                updatedDecoration.border = newValue;
                updatedRule.decoration = updatedDecoration;
            }
            
            configManager.updateRule(
                item.parentKey,
                item.ownerRuleKey,
                updatedRule.name,
                updatedRule.pattern,
                updatedRule.flags || 'gm',
                typeof updatedRule.decoration === 'string' ? {} : updatedRule.decoration
            );
            treeProvider.refresh();
            updateAllEditors();
        })
    );

    // Command to edit rule in dialog
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.editRuleInDialog', async (fileKey: string, ruleKey: string) => {
            const config = configManager.getConfig();
            if (!config || !config[fileKey]) {return;}
            
            const rule = config[fileKey].rules[ruleKey];
            if (!rule || typeof rule === 'string') {return;}
            
            await ruleFormProvider.showEditRuleForm(fileKey, ruleKey);
        })
    );

    // Command to edit rule as JSON
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.editRuleJSON', async (fileKey: string, ruleKey: string) => {
            await jsonEditorProvider.showJsonEditor(fileKey, ruleKey);
        })
    );

    // Command to toggle rule from tree
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.toggleRuleFromTree', async (fileKey: string, ruleKey: string) => {
            await configManager.toggleRule(fileKey, ruleKey);
            treeProvider.refresh();
            updateAllEditors();
        })
    );

    // Command to delete rule from tree
    context.subscriptions.push(
        vscode.commands.registerCommand('codeHighlightEvaluator.deleteRuleFromTree', async (fileKey: string, ruleKey: string) => {
            const config = configManager.getConfig();
            if (!config || !config[fileKey]) {return;}
            
            const rule = config[fileKey].rules[ruleKey];
            const ruleName = typeof rule === 'object' ? rule.name : ruleKey;
            
            const confirm = await vscode.window.showWarningMessage(
                `Delete rule "${ruleName}"?`,
                'Delete', 'Cancel'
            );
            if (confirm === 'Delete') {
                await configManager.deleteRule(fileKey, ruleKey);
                vscode.window.showInformationMessage(`Rule "${ruleName}" deleted`);
                treeProvider.refresh();
                updateAllEditors();
            }
        })
    );

    // Apply to current editor
    if (vscode.window.activeTextEditor) {
        highlightManager.updateDecorations(vscode.window.activeTextEditor);
    }

    context.subscriptions.push(configManager);
    context.subscriptions.push(highlightManager);
    context.subscriptions.push(ruleFormProvider);
    context.subscriptions.push(jsonEditorProvider);
}

async function updateAllEditors(): Promise<void> {
    if (!isHighlightingEnabled) {
        return;
    }
    for (const editor of vscode.window.visibleTextEditors) {
        await highlightManager.updateDecorations(editor);
    }
}

export function deactivate() {
    if (highlightManager) {
        highlightManager.dispose();
    }
    if (configManager) {
        configManager.dispose();
    }
    if (ruleFormProvider) {
        ruleFormProvider.dispose();
    }
    if (jsonEditorProvider) {
        jsonEditorProvider.dispose();
    }
}
