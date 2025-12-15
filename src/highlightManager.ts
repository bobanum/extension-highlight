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
        if (!config || !config.rules) {
            return;
        }

        const document = editor.document;
        const text = document.getText();
        const filePatterns = config.file_patterns || {};

        // Apply each rule
        for (const [ruleKey, ruleData] of Object.entries(config.rules)) {
            const filePatternKey = ruleData.file_pattern;
            const filePattern = filePatterns[filePatternKey];

            // Check if this file matches the pattern
            if (filePattern && !this.fileMatchesPattern(document, filePattern)) {
                continue;
            }

            if (ruleData.enabled !== false) {
                await this.applyRule(editor, text, ruleData, config.decorations || {}, ruleKey);
            }
        }
    }

    private fileMatchesPattern(document: vscode.TextDocument, filePattern: any): boolean {
        const filePath = document.uri.fsPath;
        const relativePath = filePath.replace(this.workspaceRoot, '').replace(/\\/g, '/');
        
        if (filePattern.pattern) {
            const regex = new RegExp(filePattern.pattern);
            if (!regex.test(filePath)) {
                return false;
            }
        }

        if (filePattern.directory) {
            const dirRegex = new RegExp(filePattern.directory);
            if (!dirRegex.test(relativePath)) {
                return false;
            }
        }

        return true;
    }

    private async applyRule(
        editor: vscode.TextEditor,
        text: string,
        ruleData: any,
        decorations: any,
        ruleKey: string
    ): Promise<void> {
        try {
            // Resolve decoration
            let decorationStyle: DecorationStyle = {};
            
            if (typeof ruleData.decoration === 'string') {
                const decorationName = ruleData.decoration;
                if (decorations[decorationName]) {
                    decorationStyle = decorations[decorationName];
                }
            } else if (typeof ruleData.decoration === 'object') {
                decorationStyle = ruleData.decoration;
            }

            const decorationType = this.getOrCreateDecorationType(
                ruleKey,
                decorationStyle
            );

            const ranges: vscode.Range[] = [];
            const flags = ruleData.flags || 'g';
            
            // Handle pattern as array or string
            const patterns = Array.isArray(ruleData.pattern) ? ruleData.pattern : [ruleData.pattern];
            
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
            const matchKey = `${editorKey}:${ruleKey}`;
            this.matchCounts.set(matchKey, ranges.length);
        } catch (error) {
            console.error(`Failed to apply rule ${ruleKey}:`, error);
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
