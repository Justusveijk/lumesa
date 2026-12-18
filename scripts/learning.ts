import { simulate } from '../src/engine/learning';
const r = simulate();
console.log('meal  learned  swipes-only  random  top-third');
for (let k = 0; k < r.meals; k++) console.log(String(k + 1).padStart(4), String(r.learned[k]).padStart(8), String(r.frozen[k]).padStart(12), String(r.random[k]).padStart(7), String(r.topThird[k]).padStart(10));
