// Isolated execution of the release's Code nodes and Apps Script with in-memory Google services.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const get = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const wf = JSON.parse(get('residence-check-in.json'));
const nodes = Object.fromEntries(wf.nodes.map(n => [n.name,n]));
assert.equal(wf.active, false);
for (const n of wf.nodes) assert.equal(n.credentials, undefined);
for (const [src,edges] of Object.entries(wf.connections)) {
  assert.ok(nodes[src]);
  for (const list of edges.main) for (const edge of list) assert.ok(nodes[edge.node]);
}
for (const n of ['Staff GET','eKaya Staff GET','Multi-residence Staff GET']) assert.equal(nodes[n].parameters.authentication,'headerAuth');
const id = '69f7f67b-2222-4222-a111-5b25473310e9';
const row = {submissionId:id,receivedAt:'2026-12-01T10:00:00Z',residence:'ekaya',intakeYear:2027,firstName:'Synthetic',lastName:'Fixture',email:'test@example.invalid',phone:'+27100000000',gender:'Female',room:'T1',returning:'no',reservation:'not_applicable',reason:'Other',reasonDetail:'Test only'};
function run(name,items,executed) {
  const input = {first:()=>({json:items[0]}),all:()=>items.map(json=>({json}))};
  const lookup = label => ({isExecuted:label===executed,first:()=>({json:{row}})});
  return new Function('$input','$',nodes[name].parameters.jsCode)(input,lookup)[0].json;
}
assert.equal(run('Validate questionnaire',[{body:row}],'eKaya Student POST').valid,true);
assert.equal(run('Validate questionnaire',[{body:row}],'Student POST').valid,false);
assert.equal(run('Validate questionnaire',[{body:{...row,email:'invalid'}}],'eKaya Student POST').valid,false);
assert.equal(run('Validate questionnaire',[{body:{...row,reasonDetail:''}}],'eKaya Student POST').valid,false);
const rows = [row,{...row,submissionId:'other-id',residence:'phumelela'},{...row,residence:'unknown',submissionId:'unknown'},{...row}];
for (const trigger of ['Staff GET','eKaya Staff GET','Multi-residence Staff GET']) {
  const r = run('Prepare response log',rows,trigger);
  const expected = trigger === 'Staff GET' ? ['phumelela'] : trigger === 'eKaya Staff GET' ? ['ekaya'] : ['ekaya','phumelela'];
  assert.deepEqual(r.permittedResidences,expected);
  assert.deepEqual(r.responses.map(item=>item.residence).sort(),expected);
}
assert.throws(()=>run('Prepare response log',rows,null));
function receipt(result,done=true) {return run('Check store receipt',[{done,response:{result}}],null).status;}
assert.equal(receipt({ok:true,submissionId:id}),200);
assert.equal(receipt({ok:true,submissionId:'wrong'}),503);
assert.equal(receipt({ok:true,submissionId:id},false),503);
assert.equal(receipt({ok:false,code:'idempotency_conflict'}),409);
assert.equal(receipt(undefined),503);
const headers = Object.keys(row), written=[];
let locked = false, appends = 0;
const sheet = {
 getLastRow:()=>written.length+1,getLastColumn:()=>headers.length,
 getRange:(r,c)=>({
   getDisplayValues:()=>[headers],
   getValues:()=>[written[r-2]],
   createTextFinder:id=>({matchEntireCell:()=>({findNext:()=>{
     const index = written.findIndex(values=>values[c-1]===id);
     return index>=0 ? {getRow:()=>index+2} : null;
   }})})
 })
};
const services={
 LockService:{getScriptLock:()=>({waitLock(){assert.equal(locked,false);locked=true},releaseLock(){locked=false}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>'local'})},
 SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet})},
 Sheets:{Spreadsheets:{Values:{append(body,id,tab,opts){assert.ok(locked);assert.equal(opts.valueInputOption,'RAW');appends++;written.push(body.values[0]);return {updates:{updatedRows:1}}}}}}
};
vm.createContext(services);
vm.runInContext(get('QuestionnaireStore.gs'), services);
assert.equal(services.storeQuestionnaire(row).ok,true);
assert.equal(services.storeQuestionnaire({...row,receivedAt:'2026-12-02T00:00:00Z'}).ok,true);
assert.equal(services.storeQuestionnaire({...row,firstName:'Changed'}).code,'idempotency_conflict');
assert.equal(appends,1);assert.equal(locked,false);
assert.equal(services.storeQuestionnaire({...row,submissionId:'79f7f67b-2222-4222-a111-5b25473310e9'}).ok,true);
assert.equal(appends,2);assert.equal(locked,false);
console.log('PASS: workflow graph, authenticated routes, scoped feed, questionnaire branches, idempotent saves, mismatched retries, receipt checks.');
