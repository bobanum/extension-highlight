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

interface FilePattern {
    pattern?: string;
    directory?: string;
}

interface RuleDefinition {
    name?: string;
    file_pattern: string;
    pattern: string | string[];
    flags?: string;
    decoration: string | DecorationStyle;
    enabled?: boolean;
}

interface DecorationDefinition {
    [key: string]: DecorationStyle;
}

interface HighlightConfig {
    file_patterns?: { [key: string]: FilePattern };
    rules: { [key: string]: RuleDefinition };
    decorations?: DecorationDefinition;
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
        let configPath = config.get<string>('configPath', '.vscode/highlight-config.json');
        
        // If default path doesn't exist, try root level
        let fullPath = path.join(this.workspaceRoot, configPath);
        if (!fs.existsSync(fullPath)) {
            const rootPath = path.join(this.workspaceRoot, 'highlight-config.json');
            if (fs.existsSync(rootPath)) {
                configPath = 'highlight-config.json';
            }
        }
        
        this.configPath = path.join(this.workspaceRoot, configPath);
    }

    public async loadConfig(): Promise<boolean> {
        try {
            console.log('Attempting to load config from:', this.configPath);
            if (!fs.existsSync(this.configPath)) {
                console.log('Config file not found at:', this.configPath);
                this.config = { rules: {} };
                return false;
            }

            const content = fs.readFileSync(this.configPath, 'utf8');
            this.config = JSON.parse(content) as HighlightConfig;
            console.log('Config loaded successfully. Keys:', Object.keys(this.config));
            return true;
        } catch (error) {
            console.error('Error loading config:', error);
            vscode.window.showErrorMessage(`Failed to load highlight config: ${error}`);
            return false;
        }
    }

    public async saveConfig(): Promise<void> {
        try {
            // Ensure directory exists before writing
            const dir = path.dirname(this.configPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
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

        // Watch the directory instead of the file, so we can detect creation
        const dir = path.dirname(this.configPath);
        const configFileName = path.basename(this.configPath);
        
        try {
            this.watcher = fs.watch(dir, (eventType, filename) => {
                if (filename === configFileName) {
                    this.loadConfig().then(() => {
                        this.onConfigChangeEmitter.fire();
                    });
                }
            });
        } catch (error) {
            console.error(`Failed to watch config directory: ${error}`);
        }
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
        ruleKey: string,
        ruleName: string,
        filePattern: string,
        pattern: string | string[],
        flags: string,
        decoration: string | DecorationStyle
    ): Promise<void> {
        if (!this.config) {
            this.config = { rules: {} };
        }

        if (!this.config.rules) {
            this.config.rules = {};
        }

        this.config.rules[ruleKey] = {
            name: ruleName,
            file_pattern: filePattern,
            pattern,
            flags,
            decoration
        };

        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public async deleteRule(ruleKey: string): Promise<void> {
        if (!this.config || !this.config.rules) {
            return;
        }

        delete this.config.rules[ruleKey];
        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public async toggleRule(ruleKey: string): Promise<void> {
        if (!this.config || !this.config.rules || !this.config.rules[ruleKey]) {
            return;
        }

        const rule = this.config.rules[ruleKey];
        rule.enabled = rule.enabled === false ? true : false;
        await this.saveConfig();
        this.onConfigChangeEmitter.fire();
    }

    public async updateRule(
        ruleKey: string,
        ruleName: string,
        filePattern: string,
        pattern: string | string[],
        flags: string,
        decoration: string | DecorationStyle
    ): Promise<void> {
        if (!this.config || !this.config.rules || !this.config.rules[ruleKey]) {
            return;
        }

        const existingRule = this.config.rules[ruleKey];
        const enabled = existingRule.enabled;

        this.config.rules[ruleKey] = {
            name: ruleName,
            file_pattern: filePattern,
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
