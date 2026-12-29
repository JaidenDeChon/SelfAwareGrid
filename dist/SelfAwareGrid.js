"use strict";
/// <reference types="resize-observer-browser" />
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * SelfAwareGrid provides positional awareness for the children of a grid element.
 * This allows for certain behaviors which are not available natively in the browser, such as traversing a grid via
 * keyboard like a spreadsheet, custom styling based on grid-child element positions, etc.
 * Remember to call `destroy` when finished to prevent memory leaks due to the `ResizeObserver` on the parent element.
 * @public
 */
class SelfAwareGrid {
    /**
     * Constructor.
     * @param   { Element }   rootGridElement    Grid container element.
     * @param   { number }    minChildWidth      Allows for explicitly setting the width of smallest child.
     * @param   { boolean }   allowZeroColumns   Controls whether to allow the reporting of zero columns.
     * @public
     */
    constructor(rootGridElement, minChildWidth, allowZeroColumns = true) {
        this._parentClassNamePrefix = 'self-aware-grid';
        this._childClassNamePrefix = 'self-aware-grid__child';
        this.topRowClassname = this._childClassNamePrefix + '--is-top-row';
        this.bottomRowClassname = this._childClassNamePrefix + '--is-bottom-row';
        this.leftColumnClassname = this._childClassNamePrefix + '--is-left-column';
        this.rightColumnClassname = this._childClassNamePrefix + '--is-right-column';
        this._localResizeObserver = null;
        this._mutationDebounce = 0;
        /**
         * Callback that handles mutations in the grid DOM.
         */
        this._mutationCallback = () => {
            clearTimeout(this._mutationDebounce);
            this._mutationDebounce = window.setTimeout(() => this.setupChildren(), 0);
        };
        // Set up observer and other private variables that can be set immediately.
        this._rootGridElement = rootGridElement;
        this._allowZeroColumns = allowZeroColumns;
        // Add the parent marker class.
        this._rootGridElement.classList.add(this._parentClassNamePrefix);
        // Set up mutation observation.
        this._mutationObserver = new MutationObserver(this._onDomMutation.bind(this));
        this._mutationObserver.observe(this._rootGridElement, { childList: true });
        // Measure all relevant grid values and assign appropriate classnames.
        this.setupChildren();
        // Begin watching for resize.
        this.beginObservingResize();
    }
    /**
     * ================================================================================================================
     * PRIVATE MEMBER FUNCTIONS
     * ================================================================================================================
     */
    /**
     * Calculates how many columns the grid renders.
     * @private
     */
    setCalculatedColumnCount() {
        var _a, _b;
        const rootElementWidth = this.getElementWidth(this._rootGridElement);
        const gridItemWidth = (_b = (_a = this._minChildWidth) !== null && _a !== void 0 ? _a : this.getElementWidth(this._children[0])) !== null && _b !== void 0 ? _b : 0;
        const itemsAcross = 1 + Math.floor((rootElementWidth - gridItemWidth) / (gridItemWidth + this._columnGapWidth));
        if (this._allowZeroColumns) {
            this._columnCount = itemsAcross;
        }
        else {
            this._columnCount = itemsAcross < 1 ? 1 : itemsAcross;
        }
    }
    /**
     * Calculates how many rows the grid renders.
     * @private
     */
    setCalculatedRowCount() {
        this._rowCount = Math.ceil(this._children.length / this._columnCount);
    }
    /**
     * Calculates the width in pixels of the grid container's `grid-column-gap` or `column-gap` rule.
     * @private
     */
    setMeasuredColumnGapWidth() {
        const gridColumnGap = parseFloat(getComputedStyle(this._rootGridElement).gridColumnGap);
        const columnGap = parseFloat(getComputedStyle(this._rootGridElement).columnGap);
        this._columnGapWidth = !isNaN(gridColumnGap) ? gridColumnGap : columnGap;
    }
    /**
     * Assigns `self-aware-grid` classnames to each grid child.
     * @private
     */
    assignClassNames() {
        for (let index = 0; index < this._children.length; index++) {
            const child = this._children[index];
            [...child.classList].filter(classname => !classname.startsWith(this._childClassNamePrefix));
            child.classList.add(this._childClassNamePrefix);
            child.classList.add(this._childClassNamePrefix + '--' + index);
            // Assign or replace position-dependent classnames.
            this.isTopRow(index)
                ? child.classList.add(this.topRowClassname)
                : child.classList.remove(this.topRowClassname);
            this.isBottomRow(index) && !this.isTopRow(index)
                ? child.classList.add(this.bottomRowClassname)
                : child.classList.remove(this.bottomRowClassname);
            this.isLeftColumn(index)
                ? child.classList.add(this.leftColumnClassname)
                : child.classList.remove(this.leftColumnClassname);
            this.isRightColumn(index) && !this.isLeftColumn(index)
                ? child.classList.add(this.rightColumnClassname)
                : child.classList.remove(this.rightColumnClassname);
        }
    }
    /**
     * Takes care of (re-)measuring grid values and assigning appropriate classnames.
     * @private
     */
    computeAllGridData() {
        this.measureAndSetAllGridValues();
        this.assignClassNames();
    }
    /**
     * Called when a DOM mutation occurs. Determines whether to proceed with reacting to the mutation or ignoring it.
     * @param {MutationRecord[]} mutations The list of mutations that triggered the onDomMutation function.
     * @returns
     */
    _onDomMutation(mutations) {
        const hasChildChanges = mutations.some(m => m.type === 'childList');
        if (!hasChildChanges)
            return;
        this._mutationCallback();
    }
    /**
     * ================================================================================================================
     * PUBLIC MEMBER FUNCTIONS: Positional Booleans
     * ================================================================================================================
     */
    /**
     * Determines whether the given grid-item is in the top row of the grid.
     * @param   { number }   gridItemIndex   The index of the grid-child for which to check the top row.
     * @public
     */
    isTopRow(gridItemIndex) {
        return gridItemIndex < this._columnCount;
    }
    /**
     * Determines whether the given grid-item is in the bottom row of the grid.
     * @param   { number }   gridItemIndex   The index of the grid-child for which to check the bottom row.
     * @public
     */
    isBottomRow(gridItemIndex) {
        const columns = this._columnCount;
        const rows = this._rowCount;
        const highestPotentialIndex = rows * columns - 1;
        return gridItemIndex >= highestPotentialIndex - columns + 1;
    }
    /**
     * Determines whether the given grid-item is in the left-most column of the grid.
     * @param   { number }   gridItemIndex   The index of the grid-child for which to check the left column.
     * @public
     */
    isLeftColumn(gridItemIndex) {
        return this.isNthColumn(gridItemIndex) === 0;
    }
    /**
     * Determines whether the given grid-item is in the right-most column of the grid.
     * @param   { number }   gridItemIndex   The index of the grid-child for which to check the right column.
     * @public
     */
    isRightColumn(gridItemIndex) {
        return this.isNthColumn(gridItemIndex) === this._columnCount - 1;
    }
    /**
     * Returns which column the given grid-item is in (zero-based). -1 if the element was not found.
     * @param   { number }   childElementIndex   The index of the grid-child to provide.
     * @public
     */
    isNthColumn(childElementIndex) {
        if (!this._children[childElementIndex]) {
            return -1;
        }
        return childElementIndex % this._columnCount;
    }
    /**
     * Returns which row the given grid-item is in (zero-based). -1 if the element was not found.
     * @param   { number }   childElementIndex   The index of the grid-child to provide.
     * @public
     */
    isNthRow(childElementIndex) {
        if (!this._children[childElementIndex]) {
            return -1;
        }
        return Math.floor(childElementIndex / this._columnCount);
    }
    /**
     * PUBLIC MEMBER FUNCTIONS: Positional awareness
     *     - getGridItemAbove
     *     - getGridItemBelow
     *     - getGridItemToTheLeft
     *     - getGridItemToTheRight
     */
    /**
     * Determines the index of the grid item directly above this one.
     * @param   { number }   gridItemIndex   The index of the grid-child in question.
     * @public
     */
    getGridItemAbove(gridItemIndex) {
        return this.isTopRow(gridItemIndex)
            ? 0
            : gridItemIndex - this._columnCount;
    }
    /**
     * Determines the index of the grid item directly below this one.
     * @param   { number }   gridItemIndex   The index of the grid-child in question.
     * @public
     */
    getGridItemBelow(gridItemIndex) {
        return this.isBottomRow(gridItemIndex)
            ? this._children.length - 1
            : gridItemIndex + this._columnCount;
    }
    /**
     * Determines the index of the previous grid item.
     * @param   { number }    gridItemIndex   The index of the grid-child in question.
     * @param   { boolean }   preventWrap     Controls whether the selection will wrap around to the opposite side.
     * @public
     */
    getGridItemToTheLeft(gridItemIndex, preventWrap) {
        if (preventWrap) {
            return this.isNthColumn(gridItemIndex) === 0 ? gridItemIndex : gridItemIndex - 1;
        }
        else {
            return gridItemIndex - 1;
        }
    }
    /**
     * Determines the index of the next grid item.
     * @param   { number }   gridItemIndex   The index of the grid-child in question.
     * @public
     */
    getGridItemToTheRight(gridItemIndex) {
        return gridItemIndex <= this._children.length ? gridItemIndex + 1 : gridItemIndex;
    }
    /**
     * PUBLIC MEMBER FUNCTIONS: Generalized Functionality
     *     - columnCount
     *     - rowCount
     *     - columnGapWidth
     *     - nth
     *     - getElementWidth
     *     - setupChildren
     *     - measureAndSetAllGridValues
     *     - beginObservingResize
     *     - stopObservingResize
     *     - destroy
     */
    /**
     * Returns the amount of columns the grid renders.
     * @public
     */
    columnCount() {
        return this._columnCount;
    }
    /**
     * Returns the amount of rows the grid renders.
     * @public
     */
    rowCount() {
        return this._rowCount;
    }
    /**
     * Returns the CSS `grid-column-gap` setting of the gridContainer (in px).
     * @public
     */
    columnGapWidth() {
        return this._columnGapWidth;
    }
    /**
     * Returns the grid child (Element) at the given index.
     * @param    { number }   index   The index of the desired grid child.
     * @return   { Element }
     * @public
     */
    nth(index) {
        return this._children[index];
    }
    /**
     * Calculates the width (in pixels) of a given element.
     * @param    { Element }   el   Element who's width to calculate.
     * @return   { number }
     * @public
     */
    getElementWidth(el) {
        return parseFloat(getComputedStyle(el).width);
    }
    /**
     * Rounds up all children of the parent element, uses them to calculate grid measurements, and assigns proper
     * classnames.
     * @param   { number | undefined }   minChildWidth   Allows for specifying a minimum child width (in case widths
     * change dynamically etc)
     * @public
     */
    setupChildren(minChildWidth) {
        this._children = this._rootGridElement.children;
        this._minChildWidth = this._children[0]
            ? minChildWidth !== null && minChildWidth !== void 0 ? minChildWidth : this.getElementWidth(this._children[0]) : 0;
        this.computeAllGridData();
    }
    /**
     * Responsible for calculating the dimensions and quantities for the important private member variables.
     * @public
     */
    measureAndSetAllGridValues() {
        this.setMeasuredColumnGapWidth();
        this.setCalculatedColumnCount();
        this.setCalculatedRowCount();
    }
    /**
     * Initializes the ResizeObserver assigned to the gridContainer element.
     * @public
     */
    beginObservingResize() {
        // Already observing; avoid creating a second observer that could never be stopped.
        if (this._localResizeObserver)
            return;
        this._localResizeObserver = new ResizeObserver(() => {
            this.computeAllGridData();
        });
        this._localResizeObserver.observe(this._rootGridElement);
    }
    /**
     * Kills the ResizeObserver assigned to the gridContainer element.
     * @public
     */
    stopObservingResize() {
        var _a;
        (_a = this._localResizeObserver) === null || _a === void 0 ? void 0 : _a.disconnect();
        this._localResizeObserver = null;
    }
    /**
     * Cleans up internal references, event listeners, etc.
     * @public
     */
    destroy() {
        // Add additional statements or calls as needed
        this.stopObservingResize();
        this._mutationObserver.disconnect();
        clearTimeout(this._mutationDebounce);
    }
}
exports.default = SelfAwareGrid;
//# sourceMappingURL=SelfAwareGrid.js.map