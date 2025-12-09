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

    constructor(private configManager: ConfigManager) {
        configManager.onConfigChange(() => {
            this.refresh();
        });
    }

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: HighlightItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: HighlightItem): Thenable<HighlightItem[]> {
        if (!element) {
            // Root level - show file configs
            const config = this.configManager.getConfig();
            if (!config) {
                return Promise.resolve([]);
            }

            return Promise.resolve(
                Object.keys(config).map(key => 
                    new HighlightItem(
                        key,
                        key,
                        vscode.TreeItemCollapsibleState.Collapsed,
                        'fileConfig'
                    )
                )
            );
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
                    // Reference to another rule
                    const resolved = this.configManager.resolveReference(ruleData);
                    if (!resolved) {continue;}
                    rule = resolved as Rule;
                } else {
                    rule = ruleData as Rule;
                }
                
                const displayName = rule.name || ruleKey;
                const item = new HighlightItem(
                    displayName,
                    ruleKey,
                    vscode.TreeItemCollapsibleState.None,
                    'rule',
                    element.ruleKey,
                    rule.enabled !== false
                );
                items.push(item);
            }
            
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
        public readonly enabled: boolean = true
    ) {
        super(label, collapsibleState);

        if (contextValue === 'fileConfig') {
            this.iconPath = new vscode.ThemeIcon('file-code');
        } else if (contextValue === 'rule') {
            this.iconPath = new vscode.ThemeIcon(enabled ? 'symbol-color' : 'circle-slash');
            this.description = enabled ? '' : '(disabled)';
        }
    }
}
