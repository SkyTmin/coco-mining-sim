import assert from 'node:assert/strict';
import {deltaPixels, beyondOne} from './metric.mjs';
for (const [actual, expected] of [[10.75,false],[11,false],[11.00000001,true],[11.01,true],[8.99,true],[9,false]]) {
 const delta=deltaPixels(actual,10,10);assert.equal(beyondOne(delta),expected);
}
assert.equal(beyondOne(deltaPixels(10.75,10,18)),true);
console.log('7 numerical checks passed');
