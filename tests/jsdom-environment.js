/*
 * Jest test environment on the jsdom version this repository pins, rather than the older copy bundled with
 * jest-environment-jsdom. This is the setup Jest 30 documents for choosing your own jsdom.
 */
const JSDOMEnvironment = require('@jest/environment-jsdom-abstract').default;
const jsdom = require('jsdom');

module.exports = class extends JSDOMEnvironment {
    constructor (config, context) {
        super(config, context, jsdom);
    }
};
