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
            // Root level - show file configs
            const config = this.configManager.getConfig();
            if (!config) {
                return Promise.resolve([]);
            }

            // Calculate total matches for each file config
            const activeEditor = vscode.window.activeTextEditor;
            const items = Object.keys(config).map(key => {
                let totalMatches = 0;
                if (activeEditor && this.highlightManager) {
                    const fileConfig = config[key];
                    for (const ruleKey of Object.keys(fileConfig.rules)) {
                        totalMatches += this.highlightManager.getMatchCount(
                            activeEditor.document.uri.toString(),
                            key,
                            ruleKey
                        );
                    }
                }
                
                return new HighlightItem(
                    key,
                    key,
                    vscode.TreeItemCollapsibleState.Collapsed,
                    'fileConfig',
                    undefined,
                    true,
                    undefined,
                    totalMatches
                );
            });
            
            return Promise.resolve(items);
        } else if (element.contextValue === 'fileConfig') {
            // Show rules for this file config
            const config = this.configManager.getConfig();
            if (!config || !config[element.ruleKey]) {
                return Promise.resolve([]);
            }

            const fileConfig = config[element.ruleKey];
            const items: HighlightItem[] = [];
            
            for (const [ruleKey, ruleData] of Object.entries(fileConfig.rules)) {
                let rule: Rule;
                if (typeof ruleData === 'string') {
                    const resolved = this.configManager.resolveReference(ruleData);
                    if (!resolved) {continue;}
                    rule = resolved as Rule;
                } else {
                    rule = ruleData as Rule;
                }
                
                const displayName = rule.name || ruleKey;
                const isExpanded = this.expandedRules.has(`${element.ruleKey}/${ruleKey}`);
                
                // Get match count for active editor
                let matchCount = 0;
                const activeEditor = vscode.window.activeTextEditor;
                if (activeEditor && this.highlightManager) {
                    matchCount = this.highlightManager.getMatchCount(
                        activeEditor.document.uri.toString(),
                        element.ruleKey,
                        ruleKey
                    );
                }
                
                const item = new HighlightItem(
                    displayName,
                    ruleKey,
                    isExpanded ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed,
                    'rule',
                    element.ruleKey,
                    rule.enabled !== false,
                    undefined,
                    matchCount
                );
                items.push(item);
            }
            
            return Promise.resolve(items);
        } else if (element.contextValue === 'rule' && element.parentKey) {
            // Show rule details as editable fields
            const config = this.configManager.getConfig();
            if (!config || !config[element.parentKey]) {
                return Promise.resolve([]);
            }

            const rule = config[element.parentKey].rules[element.ruleKey];
            if (!rule || typeof rule === 'string') {
                return Promise.resolve([]);
            }

            const items: HighlightItem[] = [];
            
            // Pattern field
            const patternValue = Array.isArray(rule.pattern) ? rule.pattern.join(', ') : rule.pattern;
            items.push(new HighlightItem(
                `Pattern: ${patternValue.substring(0, 50)}${patternValue.length > 50 ? '...' : ''}`,
                'pattern',
                vscode.TreeItemCollapsibleState.None,
                'ruleField',
                element.parentKey,
                true,
                element.ruleKey
            ));

            // Flags field
            items.push(new HighlightItem(
                `Flags: ${rule.flags || 'gm'}`,
                'flags',
                vscode.TreeItemCollapsibleState.None,
                'ruleField',
                element.parentKey,
                true,
                element.ruleKey
            ));

            // Decoration preview
            const decoration = typeof rule.decoration === 'string' ? null : rule.decoration;
            if (decoration) {
                items.push(new HighlightItem(
                    `Background: ${decoration.backgroundColor || 'none'}`,
                    'backgroundColor',
                    vscode.TreeItemCollapsibleState.None,
                    'ruleField',
                    element.parentKey,
                    true,
                    element.ruleKey
                ));

                items.push(new HighlightItem(
                    `Border: ${decoration.border || 'none'}`,
                    'border',
                    vscode.TreeItemCollapsibleState.None,
                    'ruleField',
                    element.parentKey,
                    true,
                    element.ruleKey
                ));
            }

            // Action buttons
            const parentRule = config[element.parentKey].rules[element.ruleKey];
            const isEnabled = typeof parentRule === 'object' ? parentRule.enabled !== false : true;
            
            items.push(new HighlightItem(
                'Edit in Dialog',
                'edit-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                element.parentKey,
                true,
                element.ruleKey
            ));

            items.push(new HighlightItem(
                'Edit JSON',
                'edit-json-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                element.parentKey,
                true,
                element.ruleKey
            ));
            
            items.push(new HighlightItem(
                isEnabled ? 'Disable' : 'Enable',
                'toggle-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                element.parentKey,
                true,
                element.ruleKey
            ));
            
            items.push(new HighlightItem(
                'Delete',
                'delete-action',
                vscode.TreeItemCollapsibleState.None,
                'ruleAction',
                element.parentKey,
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
                    arguments: [parentKey, ownerRuleKey]
                };
            } else if (ruleKey === 'edit-json-action') {
                this.iconPath = new vscode.ThemeIcon('code');
                this.command = {
                    command: 'codeHighlightEvaluator.editRuleJSON',
                    title: 'Edit JSON',
                    arguments: [parentKey, ownerRuleKey]
                };
            } else if (ruleKey === 'toggle-action') {
                this.iconPath = new vscode.ThemeIcon('eye');
                this.command = {
                    command: 'codeHighlightEvaluator.toggleRuleFromTree',
                    title: 'Toggle Rule',
                    arguments: [parentKey, ownerRuleKey]
                };
            } else if (ruleKey === 'delete-action') {
                this.iconPath = new vscode.ThemeIcon('trash');
                this.command = {
                    command: 'codeHighlightEvaluator.deleteRuleFromTree',
                    title: 'Delete Rule',
                    arguments: [parentKey, ownerRuleKey]
                };
            }
        }
    }
}
