import type { HtmlnanoModule } from '../types.js';

// Register the factory and include it in the pipeline order in index.ts.
export const exampleModule: HtmlnanoModule<{ attribute: string }> = function example({ attribute }, context) {
    // This state belongs to one processing run.
    let singleRoot = false;

    return {
        // Optional whole-tree work may be asynchronous.
        run(tree) {
            singleRoot = tree.length === 1;
        },
        // Optional synchronous visitors share one walk after all tree passes.
        visit(element) {
            if (singleRoot && !context.parserOptions.xmlMode) delete element.attrs[attribute];
        }
    };
};
