const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage()
const remote=[]
p.on('request',r=>{if(!r.url().startsWith('file:'))remote.push(r.url())})
await p.goto(require('node:url').pathToFileURL(__dirname+'/Studio.html').href)
await p.click('summary')
const row=p.locator('tbody tr').first()
await row.locator('select').selectOption('KRC2')
for(const [i,value] of ['TEST-KSS','TEST-MODEL','TEST-LICENSE'].entries())await row.locator('input').nth(i).fill(value)
await p.selectOption('#count','6')
const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')])
const data=JSON.parse(require('fs').readFileSync(await d.path()))
assert.equal(data.version,1);assert.equal(data.mode,'simulation')
const profiles=data.robotProfiles,r=profiles[0]
assert.equal(new Set(profiles.map(x=>x.id)).size,6)
assert.deepEqual([r.controllerFamily,r.kssVersion,r.modelId,r.license],['KRC2','TEST-KSS','TEST-MODEL','TEST-LICENSE'])
assert.equal(profiles[2].controllerFamily,'KRC4')
assert(profiles.slice(1).every(x=>!x.modelId&&!x.kssVersion&&!x.license))
for(const x of profiles)assert.deepEqual(x.capabilities,{RSI:null,EKI:null,screen:null,file:null})
assert.deepEqual(remote,[])
console.log('PASS v1 simulation, 6 unique IDs, both families, input retention, unknown defaults, all capabilities null, zero remote requests')
}finally{await b.close()}
})()
