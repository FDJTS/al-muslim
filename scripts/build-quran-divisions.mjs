// Run explicitly when reviewing Tanzil's partition data. CI and the app use the
// checked-in, numeric index, never a remote request or replacement Quran text.
import {readFile, writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import surahs from '../src/data/quran/surahs.json' with {type:'json'}

const source = 'https://tanzil.net/res/text/metadata/quran-data.xml'
const file = process.argv[2]
const xml = file ? await readFile(file) : await download()
async function download() {
  const response = await fetch(source)
  if (!response.ok) throw new Error('Could not retrieve Tanzil metadata')
  return Buffer.from(await response.arrayBuffer())
}

const sha256 = createHash('sha256').update(xml).digest('hex')
assert.equal(sha256,'8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a','Review upstream changes before importing')
const data=xml.toString('utf8')
assert.match(data, /<quran type="metadata" version="1.0" copyright="\(C\) 2008-2009 Tanzil.info" license="cc-by">/)

const chapters=[...data.matchAll(/<sura index="(\d+)" ayas="(\d+)" start="(\d+)"/g)]
assert.equal(chapters.length,surahs.length)
let total=0
chapters.forEach(([,index,count,start],i)=>{
 assert.equal(+index,surahs[i].id)
 assert.equal(+count,surahs[i].ayahs)
 assert.equal(+start,total)
 total+=+count
})
assert.equal(total,6236)
function divisions(tag,expected){
 const entries = [...data.matchAll(new RegExp('<'+tag+' index="([0-9]+)" sura="([0-9]+)" aya="([0-9]+)"','g'))]
 assert.equal(entries.length,expected)
 let previous=0
 return entries.map(([,index,sura,aya],i)=>{
   assert.equal(+index,i+1)
   assert.ok(+aya>=1&&+aya<=surahs[+sura-1].ayahs)
   const number=+chapters[+sura-1][3]+Number(aya)
   assert.ok(number>previous)
   previous=number
   return number
 })
}
const juz=divisions('juz',30)
const hizb=divisions('quarter',240).filter((_,i)=>i%4===0)
assert.deepEqual(juz,hizb.filter((_,i)=>i%2===0))
const page=divisions('page',604)
const sajda=divisions('sajda',15)
const notice = 'Quran Metadata 1.0 (C) 2008-2009 Tanzil.info, CC BY. Numeric starts converted to one-based ayah numbers. The first of each group of four quarters supplies a hizb boundary.'
const output = {notice,source,sha256,juz,hizb,page,sajda}
const path = new URL('../src/data/quran/divisions.json',import.meta.url)
await writeFile(path,JSON.stringify(output)+'\n')
console.log('Verified 114 surahs, 30 juz, 60 hizb, 604 pages and 15 sajda references.')
