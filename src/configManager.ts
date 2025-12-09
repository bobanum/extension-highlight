import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

interface DecorationStyle {
    backgroundColor?: string;
    border?: string;
    borderRadius?: string;
    color?: string;
    outline?: string;
    outlineColor?: string;
    outlineStyle?: string;
    outlineWidth?: string;
}

interface Rule {
    name: string;
    pattern: string | string[];
    flags?: string;
    decoration: DecorationStyle | string;
    enabled?: boolean;
}

interface FileConfig {
    extension?: string;
    pattern?: string;
    exclude?: string[];
    directory?: string;
    depth?: number;
    rules: { [key: string]: Rule | string };
}

interface HighlightConfig {
    [key: string]: FileConfig;
}

export class ConfigManager {
    private config: HighlightConfig | null = null;
    private configPath: string = '';
    private watcher: fs.FSWatcher | null = null;
    private onConfigChangeEmitter = new vscode.EventEmitter<void>();
    public readonly onConfigChange = this.onConfigChangeEmitter.event;

    constructor(private workspaceRoot: string) {
        this.updateConfigPath();
    }

    private updateConfigPath(): void {
        const config = vscode.workspace.getConfiguration('codeHighlightEvaluator');
        const configPath = config.get<string>('configPath', '.vscode/highlight-config.json');
        this.configPath = path.join(this.workspaceRoot, configPath);
    }

    public async loadConfig(): Promise<boolean> {
        try {
            if (!fs.existsSync(this.configPath)) {
                console.log('Config file not found, creating default config');
                this.config = {};
                await this.saveConfig();
                return false;
            }

            const content = fs.readFileSync(this.configPath, 'utf8');
            this.config = JSON.parse(content);
            return true;
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to load highlight config: ${error}`);
            return false;
        }
    }

    public async saveConfig(): Promise<void> {
        try {
            const content = JSON.stringify(this.config, null, 2);
            fs.writeFileSync(this.configPath, content, 'utf8');
        } catch (error) {
            vscode.window.showErrorMessage(`Failed to save highlight config: ${error}`);
        }
    }

    public watchConfig(): void {
        if (this.watcher) {
            this.watcher.close();
        }

        this.watcher = fs.watch(this.configPath, (eventType) => {
            if (eventType === 'change') {
                this.loadConfig().then(() => {
                    this.onConfigChangeEmitter.fire();
                });
            }
        });
    }

    public getConfig(): HighlightConfig | null {
        return this.config;
    }

    public resolveReference(ref: string): Rule | null {
        if (!this.config) {
            return null;
        }

        const parts = ref.split('/');
        let current: any = this.config;

        for (const part of parts) {
            if (current && typeof current === 'object' && part in current) {
                current = current[part];
            } else {
                return null;
            }
        }

        return current as Rule;
    }

    public async addRule(
        fileConfigKey: string,
        ruleKey: string,
        ruleName: string,
        pattern: string | string[],
        flags: string,
        decoration: DecorationStyle
    ): Promise<void> {
        if (!this.config) {
            this.config = {};
        }

        if (!this.config[fileConfigKey]) {
            this.config[fileConfigKey] = {
                rules: {}
            };
        }

        this.config[fileConfigKey].rules[ruleKey] = {
            name: ruleName,
            pattern,
            flags,
            decoration
        };

        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public async deleteRule(fileConfigKey: string, ruleKey: string): Promise<void> {
        if (!this.config || !this.config[fileConfigKey]) {
            return;
        }

        delete this.config[fileConfigKey].rules[ruleKey];
        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public async toggleRule(fileConfigKey: string, ruleKey: string): Promise<void> {
        if (!this.config || !this.config[fileConfigKey] || !this.config[fileConfigKey].rules[ruleKey]) {
            return;
        }

        const rule = this.config[fileConfigKey].rules[ruleKey];
        if (typeof rule === 'string') {
            return; // Cannot toggle referenced rules
        }

        rule.enabled = rule.enabled === false ? true : false;
        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public async updateRule(
        fileConfigKey: string,
        ruleKey: string,
        ruleName: string,
        pattern: string | string[],
        flags: string,
        decoration: DecorationStyle
    ): Promise<void> {
        if (!this.config || !this.config[fileConfigKey]) {
            return;
        }

        const existingRule = this.config[fileConfigKey].rules[ruleKey];
        const enabled = typeof existingRule === 'object' ? existingRule.enabled : true;

        this.config[fileConfigKey].rules[ruleKey] = {
            name: ruleName,
            pattern,
            flags,
            decoration,
            enabled
        };

        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public dispose(): void {
        if (this.watcher) {
            this.watcher.close();
        }
        this.onConfigChangeEmitter.dispose();
    }
}
