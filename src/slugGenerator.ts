export class SlugGenerator {
    /**
     * Converts text to a URL-friendly slug
     * @param text The text to convert to a slug
     * @returns A slugified version of the text
     */
    public static slugify(text: string): string {
        return text
            .toString()
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '_')           // Replace spaces with _
            .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
            .replace(/\_\_+/g, '_')         // Replace multiple _ with single _
            .replace(/^-+/, '')             // Trim _ from start of text
            .replace(/-+$/, '');            // Trim _ from end of text
    }

    /**
     * Generates a slug from selected text with a maximum length
     * @param text The text to convert
     * @param maxLength Maximum length of the slug (default: 30)
     * @returns A shortened slug
     */
    public static slugifySelection(text: string, maxLength: number = 30): string {
        const slug = this.slugify(text);
        if (slug.length <= maxLength) {
            return slug;
        }
        // Truncate but try to keep whole words
        const truncated = slug.substring(0, maxLength);
        const lastUnderscore = truncated.lastIndexOf('_');
        if (lastUnderscore > maxLength / 2) {
            return truncated.substring(0, lastUnderscore);
        }
        return truncated;
    }
}
