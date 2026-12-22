import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import SelfAwareGrid from '../src';

/**
 * Guards for docs/security/security-standard.md, section 2 (code rules).
 */

const observers: { disconnected: boolean }[] = [];

// jsdom doesn't implement ResizeObserver, which SelfAwareGrid starts in its constructor.
global.ResizeObserver = class {
    disconnected = false;
    constructor () { observers.push(this); }
    observe () {}
    unobserve () {}
    disconnect () { this.disconnected = true; }
};

function makeGrid (childMarkup: string[]): HTMLElement {
    const grid = document.createElement('div');
    grid.style.width = '800px';
    for (const markup of childMarkup) {
        const child = document.createElement('div');
        child.style.width = '64px';
        child.innerHTML = markup;
        grid.appendChild(child);
    }
    document.body.appendChild(grid);
    return grid;
}

describe('security: no HTML sinks in src (standard 2.1)', () => {
    const sinks = /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\s*\(|new\s+Function)\b|javascript:/;
    const dir = join(__dirname, '..', 'src');

    for (const file of readdirSync(dir).filter(name => name.endsWith('.ts'))) {
        it(`${file} uses no HTML or code-evaluation sink`, () => {
            expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(sinks);
        });
    }
});

describe('security: children are only ever given classnames (standard 1, 2.2)', () => {
    it('leaves child markup and attributes untouched and adds only prefixed classnames', () => {
        const hostile = '<img src="x" data-x="&quot;><script>">text';
        const grid = makeGrid([hostile, hostile, hostile]);
        const before = [...grid.children].map(child => child.innerHTML);

        const instance = new SelfAwareGrid(grid);

        [...grid.children].forEach((child, index) => {
            expect(child.innerHTML).toBe(before[index]);
            expect([...child.attributes].map(attribute => attribute.name).sort()).toEqual(['class', 'style']);
            for (const name of child.classList) {
                expect(name).toMatch(/^self-aware-grid__child(--[a-z-]+|--\d+)?$/);
            }
        });

        instance.destroy();
        grid.remove();
    });
});

describe('security: destroy() releases everything it started (standard 2.5)', () => {
    it('disconnects the ResizeObserver and stops reacting to DOM changes', async () => {
        const grid = makeGrid(['a', 'b']);
        const instance = new SelfAwareGrid(grid);
        const resizeObserver = observers[observers.length - 1];

        instance.destroy();
        expect(resizeObserver.disconnected).toBe(true);

        const added = document.createElement('div');
        grid.appendChild(added);
        await new Promise(resolve => setTimeout(resolve, 10));

        expect(added.classList.length).toBe(0);
        grid.remove();
    });

    it('does not start a second ResizeObserver when beginObservingResize is called again', () => {
        const grid = makeGrid(['a']);
        const instance = new SelfAwareGrid(grid);
        const count = observers.length;

        instance.beginObservingResize();
        expect(observers.length).toBe(count);

        instance.destroy();
        grid.remove();
    });
});
