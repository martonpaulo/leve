// A small test harness for gjs, the extension's own engine: no dependency to install.
// A test records every mismatch instead of stopping at the first, so one run names them all.

const tests = [];

export function test(name, fn) {
    tests.push({name, fn});
}

function same(a, b) {
    if (a instanceof Set)
        a = [...a].sort();
    if (b instanceof Set)
        b = [...b].sort();
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
            a.every((item, i) => same(item, b[i]));
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        return [...keys].every(key => same(a[key], b[key]));
    }
    return Object.is(a, b) || (a === null && b === undefined) || (a === undefined && b === null);
}

export class Checker {
    constructor() {
        this.failures = [];
        this.count = 0;
    }

    equal(actual, expected, label) {
        this.count++;
        if (!same(actual, expected)) {
            const show = v => JSON.stringify(v instanceof Set ? [...v] : v);
            this.failures.push(`${label}: got ${show(actual)}, expected ${show(expected)}`);
        }
    }

    ok(value, label) {
        this.equal(Boolean(value), true, label);
    }
}

/** Runs every registered test; returns the number of failed tests. */
export async function runAll(print) {
    let failed = 0;
    let checks = 0;
    for (const {name, fn} of tests) {
        const checker = new Checker();
        try {
            await fn(checker);
        } catch (error) {
            checker.failures.push(`threw ${error}\n${error.stack ?? ''}`);
        }
        checks += checker.count;
        if (checker.failures.length > 0) {
            failed++;
            print(`not ok - ${name}`);
            for (const failure of checker.failures)
                print(`    ${failure}`);
        } else {
            print(`ok - ${name} (${checker.count} checks)`);
        }
    }
    print(`${tests.length - failed} of ${tests.length} tests passed, ${checks} checks`);
    if (checks === 0)
        failed++;
    return failed;
}
