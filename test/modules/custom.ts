import { expect } from 'expect';
import * as htmlnano from '../../dist/index.mjs';
import { init } from '../htmlnano.ts';
import type { HtmlTree, HtmlnanoOptions } from '../../src/types.js';

describe('custom', () => {
    it('should apply a custom minifier module', () => {
        return init(
            '<div><span>hello</span></div>',
            '<div>hello</div>',
            { custom: getRemoveTagFunction('span') }
        );
    });

    it('should apply multiple custom minifier modules', () => {
        return init(
            '<div><span>hello</span></div>',
            '<div>hello</div>',
            { custom: [getRemoveTagFunction('span'), getRemoveTagFunction('span')] }
        );
    });

    it('should ignore falsy custom modules', () => {
        const customModules = [null, getRemoveTagFunction('span'), false] as unknown as
            HtmlnanoOptions['custom'];

        return init(
            '<div><span>hello</span></div>',
            '<div>hello</div>',
            { custom: customModules }
        );
    });

    it('should apply custom modules in order', () => {
        const order: string[] = [];

        function first(tree: HtmlTree): HtmlTree {
            order.push('first');
            return tree;
        }

        function second(tree: HtmlTree): HtmlTree {
            order.push('second');
            return tree;
        }

        return init(
            '<div></div>',
            '<div></div>',
            { custom: [first, second] }
        ).then(() => {
            expect(order).toEqual(['first', 'second']);
        });
    });

    it('should pass htmlnano options to the custom function', () => {
        let received: Partial<HtmlnanoOptions> | undefined;

        function capture(tree: HtmlTree, options: Partial<HtmlnanoOptions>): HtmlTree {
            received = options;
            return tree;
        }

        return init(
            '<div></div>',
            '<div></div>',
            { custom: capture, collapseWhitespace: 'conservative' }
        ).then(() => {
            expect(received).toBeTruthy();
            expect(received!.custom).toBe(capture);
            expect(received!.collapseWhitespace).toBe('conservative');
        });
    });

    it('should await a custom function that returns a promise', () => {
        function asyncRemoveSpan(tree: HtmlTree): Promise<HtmlTree> {
            return new Promise((resolve) => {
                setTimeout(() => {
                    htmlnano.walk(tree, (node) => {
                        if (node.type === 'element' && node.tag === 'span') return node.children;
                        return node;
                    });
                    resolve(tree);
                }, 5);
            });
        }

        return init(
            '<div><span>hello</span></div>',
            '<div>hello</div>',
            { custom: asyncRemoveSpan }
        );
    });

    it('should await multiple promise-returning custom functions in order', () => {
        const order: string[] = [];

        function asyncStep(name: string) {
            return (tree: HtmlTree): Promise<HtmlTree> => {
                return new Promise((resolve) => {
                    setTimeout(() => {
                        order.push(name);
                        resolve(tree);
                    }, 5);
                });
            };
        }

        return init(
            '<div></div>',
            '<div></div>',
            { custom: [asyncStep('a'), asyncStep('b')] }
        ).then(() => {
            expect(order).toEqual(['a', 'b']);
        });
    });

    it('should propagate errors thrown from a custom function', () => {
        function throwing(): HtmlTree {
            throw new Error('custom boom');
        }

        return htmlnano.minify('<div></div>', { preset: {}, custom: throwing }).then(
            () => {
                throw new Error('should have thrown');
            },
            (error: unknown) => {
                expect((error as Error).message).toBe('custom boom');
            }
        );
    });

    it('should propagate rejected promises from a custom function', () => {
        function rejecting(): Promise<HtmlTree> {
            return Promise.reject(new Error('async boom'));
        }

        return htmlnano.minify('<div></div>', { preset: {}, custom: rejecting }).then(
            () => {
                throw new Error('should have rejected');
            },
            (error: unknown) => {
                expect((error as Error).message).toBe('async boom');
            }
        );
    });
});

function getRemoveTagFunction(tag: string) {
    return (tree: HtmlTree, options?: HtmlnanoOptions): HtmlTree => {
        expect(options?.custom).toBeTruthy();

        htmlnano.walk(tree, (node) => {
            if (node.type === 'element' && node.tag === tag) return node.children;
            return node;
        });

        return tree;
    };
}
