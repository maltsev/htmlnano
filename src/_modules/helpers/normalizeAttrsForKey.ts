import type { HtmlAttributes } from '../../types.js';

type NormalizeAttrsForKeyConfig = {
    baseAttrs?: HtmlAttributes;
    booleanAttrs: Set<string>;
    skippedAttrs: Set<string>;
};

export function normalizeAttrsForKey(
    attrs: HtmlAttributes,
    config: NormalizeAttrsForKeyConfig
) {
    const normalized = Object.assign(Object.create(null) as HtmlAttributes, config.baseAttrs);

    for (const [key, value] of Object.entries(attrs)) {
        if (config.skippedAttrs.has(key)) {
            continue;
        }

        if (config.booleanAttrs.has(key)) {
            normalized[key] = true;
            continue;
        }

        normalized[key] = value;
    }

    return normalized;
}
