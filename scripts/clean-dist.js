const fs = require('fs')
const path = require('path')

const target = path.resolve(__dirname, '..', 'dist')

fs.rmSync(target, { recursive: true, force: true })
console.log('[clean] dist removed')
