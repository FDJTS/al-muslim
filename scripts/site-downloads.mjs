// Pages injects a public release snapshot at build time. No visitor connects to the API.
import {readFileSync} from 'node:fs';

export function downloads(version,repo,t,icons,escape,releaseFile) {
  const desktop = 'Al-Muslim-'+version+'-';
  const files = {
    android: [['APK','al-muslim-v'+version+'.apk']],
    windows: [['EXE · x64',desktop+'win-x64.exe']],
    mac: ['arm64','x64'].flatMap(arch => ['dmg','zip'].map(type=>
      [(arch==='arm64'?'Apple silicon':'Intel')+' · '+type.toUpperCase(), desktop+'mac-'+arch+'.'+type])),
    linux: ['AppImage','deb','rpm'].map(type=>[(type==='AppImage'?type:type.toUpperCase())+' · x64', desktop+'linux-x64.'+type]),
  };
  const release = releaseFile ? JSON.parse(readFileSync(releaseFile,'utf8')) : null;
  if (release && (release.tag_name!=='v'+version || release.draft!==false || release.prerelease!==version.includes('-')))
    throw new Error('Review the public GitHub release metadata before deploying.');
  return Object.fromEntries(Object.entries(files).map(([platform,formats])=>{
    const items = formats.map(([label,name])=>{
      const url = repo+'/releases/download/v'+version+'/'+name;
      const asset = release?.assets.find(item=>item.name===name && item.state==='uploaded' &&
        item.size>0 && item.browser_download_url.toLowerCase()===url.toLowerCase() &&
        /^sha256:[0-9a-f]{64}$/.test(item.digest));
      const format = '<bdi dir="ltr">'+label+' · v'+escape(version)+'</bdi>';
      if (!asset) return '<li>'+format+'<span>'+escape(t.get.pending)+'</span></li>';
      return '<li><a href="'+url+'">'+icons.Download+escape(t.get.download)+' '+format+'</a>'+
        '<details><summary>'+escape(t.get.verify)+' · SHA-256</summary><code dir="ltr">'+asset.digest.slice(7)+'</code></details></li>';
    });
    return [platform,'<ul class="packages">'+items.join('')+'</ul>'];
  }));
}
