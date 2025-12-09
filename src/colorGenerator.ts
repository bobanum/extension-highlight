interface DecorationStyle {
    backgroundColor?: string;
    border?: string;
    borderRadius?: string;
    color?: string;
}

export class ColorGenerator {
    /**
     * Generates a random visible color for highlighting
     * Avoids colors that are too light or too close to white
     */
    public static generateRandomDecoration(): DecorationStyle {
        // Generate HSL color with controlled saturation and lightness
        const hue = Math.floor(Math.random() * 360);
        const saturation = 60 + Math.floor(Math.random() * 40); // 60-100%
        const lightness = 40 + Math.floor(Math.random() * 30); // 40-70%

        const backgroundColor = `hsla(${hue}, ${saturation}%, ${lightness}%, 0.3)`;
        const borderColor = `hsl(${hue}, ${saturation}%, ${Math.max(20, lightness - 20)}%)`;

        return {
            backgroundColor,
            border: `1px solid ${borderColor}`,
            borderRadius: '4px'
        };
    }

    /**
     * Converts HSL to RGB
     */
    private static hslToRgb(h: number, s: number, l: number): [number, number, number] {
        s /= 100;
        l /= 100;

        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;

        let r = 0, g = 0, b = 0;

        if (h >= 0 && h < 60) {
            r = c; g = x; b = 0;
        } else if (h >= 60 && h < 120) {
            r = x; g = c; b = 0;
        } else if (h >= 120 && h < 180) {
            r = 0; g = c; b = x;
        } else if (h >= 180 && h < 240) {
            r = 0; g = x; b = c;
        } else if (h >= 240 && h < 300) {
            r = x; g = 0; b = c;
        } else if (h >= 300 && h < 360) {
            r = c; g = 0; b = x;
        }

        return [
            Math.round((r + m) * 255),
            Math.round((g + m) * 255),
            Math.round((b + m) * 255)
        ];
    }
}
