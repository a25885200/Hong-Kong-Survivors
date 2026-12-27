import { writeFileSync } from 'node:fs';
writeFileSync(new URL('./_probe3.txt', import.meta.url), 'alive ' + process.pid);
