import * as vscode from 'vscode';
import { ConfigManager } from './configManager';
import { FileMatcher } from './fileMatcher';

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

export class HighlightManager {
    private decorationTypes: Map<string, vscode.TextEditorDecorationType> = new Map();
    private activeDecorations: Map<string, vscode.TextEditorDecorationType[]> = new Map();
    private matchCounts: Map<string, number> = new Map();

    constructor(
        private configManager: ConfigManager,
        private fileMatcher: FileMatcher,
        private workspaceRoot: string
    ) {}

    public async updateDecorations(editor: vscode.TextEditor): Promise<void> {
        // Clear existing decorations for this editor
        this.clearDecorations(editor);
        
        // Reset match counts for this editor
        const editorKey = editor.document.uri.toString();
        this.matchCounts.clear();

        const config = this.configManager.getConfig();
        if (!config) {
            return;
        }

        const document = editor.document;
        const text = document.getText();

        // Find matching file configurations
        for (const [configKey, fileConfig] of Object.entries(config)) {
            if (!this.fileMatcher.matchesConfig(document, fileConfig, this.workspaceRoot)) {
                continue;
            }

            // Apply rules for this configuration
            for (const [ruleKey, rule] of Object.entries(fileConfig.rules)) {
                const resolvedRule = this.resolveRule(rule, configKey, ruleKey);
                if (resolvedRule && resolvedRule.enabled !== false) {
                    await this.applyRule(editor, text, resolvedRule, configKey, ruleKey);
                }
            }
        }
    }

    private resolveRule(rule: Rule | string, configKey: string, ruleKey: string): Rule | null {
        if (typeof rule === 'string') {
            // Reference to another rule
            return this.configManager.resolveReference(rule);
        }

        if (typeof rule.decoration === 'string') {
            // Reference in decoration
            const resolvedRule = this.configManager.resolveReference(rule.decoration);
            if (resolvedRule && typeof resolvedRule.decoration !== 'string') {
                return {
                    ...rule,
                    decoration: resolvedRule.decoration
                };
            }
        }

        return rule;
    }

    private async applyRule(
        editor: vscode.TextEditor,
        text: string,
        rule: Rule,
        configKey: string,
        ruleKey: string
    ): Promise<void> {
        try {
            const decorationType = this.getOrCreateDecorationType(
                `${configKey}-${ruleKey}`,
                rule.decoration as DecorationStyle
            );

            const ranges: vscode.Range[] = [];
            const flags = rule.flags || 'g';
            
            // Handle pattern as array or string
            const patterns = Array.isArray(rule.pattern) ? rule.pattern : [rule.pattern];
            
            for (const pattern of patterns) {
                const regex = new RegExp(pattern, flags);
                let match;

                while ((match = regex.exec(text)) !== null) {
                    // Check if pattern has capturing groups
                    if (match.length > 1) {
                        // Highlight only captured groups
                        for (let i = 1; i < match.length; i++) {
                            if (match[i] !== undefined) {
                                const captureStart = match.index + match[0].indexOf(match[i]);
                                const startPos = editor.document.positionAt(captureStart);
                                const endPos = editor.document.positionAt(captureStart + match[i].length);
                                ranges.push(new vscode.Range(startPos, endPos));
                            }
                        }
                    } else {
                        // No capturing groups, highlight entire match
                        const startPos = editor.document.positionAt(match.index);
                        const endPos = editor.document.positionAt(match.index + match[0].length);
                        ranges.push(new vscode.Range(startPos, endPos));
                    }
                }
            }

            editor.setDecorations(decorationType, ranges);

            // Track active decorations
            const editorKey = editor.document.uri.toString();
            if (!this.activeDecorations.has(editorKey)) {
                this.activeDecorations.set(editorKey, []);
            }
            this.activeDecorations.get(editorKey)!.push(decorationType);
            
            // Store match count
            const matchKey = `${editorKey}:${configKey}:${ruleKey}`;
            this.matchCounts.set(matchKey, ranges.length);
        } catch (error) {
            console.error(`Failed to apply rule ${rule.name}:`, error);
        }
    }

    private getOrCreateDecorationType(key: string, decoration: DecorationStyle): vscode.TextEditorDecorationType {
        if (this.decorationTypes.has(key)) {
            return this.decorationTypes.get(key)!;
        }

        const decorationType = vscode.window.createTextEditorDecorationType(decoration);
        this.decorationTypes.set(key, decorationType);
        return decorationType;
    }

    private clearDecorations(editor: vscode.TextEditor): void {
        const editorKey = editor.document.uri.toString();
        const decorations = this.activeDecorations.get(editorKey);
        
        if (decorations) {
            for (const decorationType of decorations) {
                editor.setDecorations(decorationType, []);
            }
            this.activeDecorations.delete(editorKey);
        }
    }

    public clearAllDecorations(): void {
        for (const decorationType of this.decorationTypes.values()) {
            decorationType.dispose();
        }
        this.decorationTypes.clear();
        this.activeDecorations.clear();
        this.matchCounts.clear();
    }
    
    public getMatchCount(editorUri: string, configKey: string, ruleKey: string): number {
        const matchKey = `${editorUri}:${configKey}:${ruleKey}`;
        return this.matchCounts.get(matchKey) || 0;
    }

    public dispose(): void {
        this.clearAllDecorations();
    }
}
