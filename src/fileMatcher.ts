import * as vscode from 'vscode';
import * as path from 'path';

interface FileConfig {
    extension?: string;
    pattern?: string;
    exclude?: string[];
    directory?: string;
    depth?: number;
    rules: { [key: string]: any };
}

export class FileMatcher {
    public matchesConfig(document: vscode.TextDocument, config: FileConfig, workspaceRoot: string): boolean {
        const relativePath = path.relative(workspaceRoot, document.fileName).replace(/\\/g, '/');
        const fileName = path.basename(document.fileName);
        const dirName = path.dirname(relativePath);

        // Check exclusions first
        if (config.exclude) {
            for (const excludePattern of config.exclude) {
                const regex = new RegExp(excludePattern);
                if (regex.test(relativePath)) {
                    return false;
                }
            }
        }

        // Check extension
        if (config.extension) {
            const extensions = config.extension.split('|');
            const fileExt = path.extname(document.fileName);
            if (!extensions.some(ext => fileExt === ext)) {
                return false;
            }
        }

        // Check pattern
        if (config.pattern) {
            const regex = new RegExp(config.pattern);
            if (!regex.test(fileName) && !regex.test(relativePath)) {
                return false;
            }
        }

        // Check directory
        if (config.directory) {
            const regex = new RegExp(config.directory);
            if (!regex.test(dirName) && !regex.test(relativePath)) {
                return false;
            }
        }

        // Check depth
        if (config.depth !== undefined) {
            const depth = relativePath.split('/').length - 1;
            if (depth > config.depth) {
                return false;
            }
        }

        return true;
    }
}
