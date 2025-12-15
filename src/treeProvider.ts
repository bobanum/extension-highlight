import * as vscode from 'vscode';
import { ConfigManager } from './configManager';

interface Rule {
    name: string;
    pattern: string | string[];
    flags?: string;
    decoration: any;
    enabled?: boolean;
}

export class HighlightTreeProvider implements vscode.TreeDataProvider<HighlightItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<HighlightItem | undefined | null | void> = new vscode.EventEmitter<HighlightItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<HighlightItem | undefined | null | void> = this._onDidChangeTreeData.event;
    private expandedRules: Set<string> = new Set();
    private highlightManager: any = null;

    constructor(private configManager: ConfigManager) {
        configManager.onConfigChange(() => {
            this.refresh();
        });
    }
    
    public setHighlightManager(manager: any): void {
        this.highlightManager = manager;
    }

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: HighlightItem): vscode.TreeItem {
        return element;
    }

    public toggleRuleExpansion(fileKey: string, ruleKey: string): void {
        const key = `${fileKey}/${ruleKey}`;
        if (this.expandedRules.has(key)) {
            this.expandedRules.delete(key);
        } else {
            this.expandedRules.add(key);
        }
        this.refresh();
    }

    getChildren(element?: HighlightItem): Thenable<HighlightItem[]> {
        if (!element) {
            // Root level - show all rules
            const config = this.configManager.getConfig();
            if (!config || !config.rules) {
                return Promise.resolve([]);
            }

            const activeEditor = vscode.window.activeTextEditor;
            const items: HighlightItem[] = [];
            
            for (const [ruleKey, ruleData] of Object.entries(config.rules)) {
                const displayName = ruleData.name || ruleKey;
                const isExpanded = this.expandedRules.has(ruleKey);
                
                // Get match count for active editor
                let matchCount = 0;
                if (activeEditor && this.highlightManager) {
                    matchCount = this.highlightManager.getMatchCount(
                        activeEditor.document.uri.toString(),
                        ruleKey
                    );
                }
                
                const item = new HighlightItem(
                    displayName,
                    ruleKey,
                    isExpanded ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed,
                    'rule',
                    undefined,
                    ruleData.enabled !== false,
                    undefined,
                    matchCount
                );
                items.push(item);
            }
            
            return Promise.resolve(items);
        } else if (element.contextValue === 'rule') {
            // Show rule details as editable fields
            const config = this.configManager.getConfig();
            if (!config || !config.rules || !config.rules[element.ruleKey]) {
                return Promise.resolve([]);
            }

            const ruleData = config.rules[element.ruleKey];
            const items: HighlightItem[] = [];
            
            // Pattern field
            const patternValue = Array.isArray(ruleData.pattern) ? ruleData.pattern.join(', ') : ruleData.pattern;
            items.push(new HighlightItem(
                `Pattern: ${patternValue.substring(0, 50)}${patternValue.length > 50 ? '...' : ''}`,
                'pattern',
                vscode.TreeItemCollapsibleState.None,
                'ruleField',
                undefined,
                true,
                element.ruleKey
            ));

            // Flags field
            items.push(new HighlightItem(
                `Flags: ${ruleData.flags || 'gm'}`,
                'flags',
                vscode.TreeItemCollapsibleState.None,
                'ruleField',
                undefined,
                true,
                element.ruleKey
            ));

            // File pattern field
            items.push(new HighlightItem(
                `File Pattern: ${ruleData.file_pattern}`,
                'file_pattern',
                vscode.TreeItemCollapsibleState.None,
                'ruleField',
                undefined,
                true,
                element.ruleKey
            ));

            // Decoration field
            const decorationName = typeof ruleData.decoration === 'string' ? ruleData.decoration : 'custom';
            items.push(new HighlightItem(
                `Decoration: ${decorationName}`,
                'decoration',
                vscode.TreeItemCollapsibleState.None,
                'ruleField',
                undefined,
                true,
                element.ruleKey
            ));

            // Action buttons
            const isEnabled = ruleData.enabled !== false;
            
            items.push(new HighlightItem(
                'Edit in Dialog',
                'edit-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                undefined,
                true,
                element.ruleKey
            ));

            items.push(new HighlightItem(
                'Edit JSON',
                'edit-json-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                undefined,
                true,
                element.ruleKey
            ));
            
            items.push(new HighlightItem(
                isEnabled ? 'Disable' : 'Enable',
                'toggle-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                undefined,
                true,
                element.ruleKey
            ));
            
            items.push(new HighlightItem(
                'Delete',
                'delete-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                undefined,
                true,
                element.ruleKey
            ));
            
            return Promise.resolve(items);
        }

        return Promise.resolve([]);
    }
}

export class HighlightItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly ruleKey: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState,
        public readonly contextValue: string,
        public readonly parentKey?: string,
        public readonly enabled: boolean = true,
        public readonly ownerRuleKey?: string,
        public readonly matchCount?: number
    ) {
        super(label, collapsibleState);

        if (contextValue === 'fileConfig') {
            this.iconPath = new vscode.ThemeIcon('file-code');
            if (matchCount !== undefined) {
                this.description = `${matchCount}x`;
            }
        } else if (contextValue === 'rule') {
            this.iconPath = new vscode.ThemeIcon(enabled ? 'symbol-color' : 'circle-slash');
            if (!enabled) {
                this.description = '(disabled)';
            } else if (matchCount !== undefined && matchCount > 0) {
                this.description = `${matchCount}x`;
            } else {
                this.description = '';
            }
        } else if (contextValue === 'ruleField') {
            this.iconPath = new vscode.ThemeIcon('symbol-field');
            this.command = {
                command: 'codeHighlightEvaluator.editField',
                title: 'Edit Field',
                arguments: [this]
            };
        } else if (contextValue === 'ruleAction') {
            if (ruleKey === 'edit-action') {
                this.iconPath = new vscode.ThemeIcon('edit');
                this.command = {
                    command: 'codeHighlightEvaluator.editRuleInDialog',
                    title: 'Edit Rule',
                    arguments: [ownerRuleKey]
                };
            } else if (ruleKey === 'edit-json-action') {
                this.iconPath = new vscode.ThemeIcon('code');
                this.command = {
                    command: 'codeHighlightEvaluator.editRuleJSON',
                    title: 'Edit JSON',
                    arguments: [ownerRuleKey]
                };
            } else if (ruleKey === 'toggle-action') {
                this.iconPath = new vscode.ThemeIcon('eye');
                this.command = {
                    command: 'codeHighlightEvaluator.toggleRuleFromTree',
                    title: 'Toggle Rule',
                    arguments: [ownerRuleKey]
                };
            } else if (ruleKey === 'delete-action') {
                this.iconPath = new vscode.ThemeIcon('trash');
                this.command = {
                    command: 'codeHighlightEvaluator.deleteRuleFromTree',
                    title: 'Delete Rule',
                    arguments: [ownerRuleKey]
                };
            }
        }
    }
}
