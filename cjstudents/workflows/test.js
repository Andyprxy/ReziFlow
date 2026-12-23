import paths from './paths.json' with { type: 'json' }
import { sample, post } from '../lib/hooks.js'
const action = Object.keys(paths).find((k) => paths[k] === process.argv[2])
if (!action) throw Error('Choose a path, e.g. npm run hook -- cj-log-snag')
console.log(await post(action, sample(action)))
