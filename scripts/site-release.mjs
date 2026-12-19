// Optional network step on the Pages runner. Unauthenticated requests exclude drafts.
import { writeFileSync } from 'node:fs';
import { version } from 'node:process';
import { readFileSync } from 'node:fs';

const tag='v'+JSON.parse(readFileSync('package.json','utf8')).version;
const url='https://api.github.com/repos/fut0r/al-muslim/releases/tags/'+encodeURIComponent(tag);
const res=await fetch(url,{headers:{'User-Agent':'Al-Muslim-pages/'+version},redirect:'error',signal:AbortSignal.timeout(15000)});
if (res.status===404) console.log('No public release for '+tag+'. Direct installer links will stay hidden.');
else if (!res.ok) throw new Error('Cannot check official release assets: '+res.status);
else writeFileSync(process.argv[2],JSON.stringify(await res.json()),{flag:'wx'});
