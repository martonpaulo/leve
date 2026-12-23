// Runs the extension's JavaScript tests in gjs: `gjs -m gnome/tests/run.js` (scripts/gnome-test.sh).
import System from 'system';

import {runAll} from './harness.js';
import './cases.test.js';
import './copy.test.js';
import './parts.test.js';

const failed = await runAll(print);
System.exit(failed > 0 ? 1 : 0);
