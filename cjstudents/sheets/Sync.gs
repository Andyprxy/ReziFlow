// Attach to a private Google Sheets copy of the supplied workbook.
// Use Script properties PORTAL_ORIGIN and SHEET_KEY. Restrict editor access.
function onOpen() {
 SpreadsheetApp.getUi().createMenu('RezFlow').addItem('Sync now','syncRezFlow').addToUi();
}
function syncRezFlow() {
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(1000))return;
 try{
  const book=SpreadsheetApp.getActiveSpreadsheet();
  const props=PropertiesService.getScriptProperties();
  const origin=props.getProperty('PORTAL_ORIGIN'),key=props.getProperty('SHEET_KEY');
  if(!/^https:\/\/[a-z0-9.-]+$/i.test(origin)||!key)throw Error('Check the portal origin and sheet key.');
  const tab=book.getSheetByName('Staff_Updates'),gps=book.getSheetByName('Live_Telemetry');
  const rows=tab.getRange(2,1,Math.max(1,tab.getLastRow()-1),6).getDisplayValues();
  const updates=[];
  rows.forEach(([action,target,value,note,id,result],i)=>{
   if(!action||result||updates.length>=100)return;
   if(!id){id=Utilities.getUuid();tab.getRange(i+2,5).setValue(id)}
   updates.push({action,target,value,note,id,row:i+2});
  });
  SpreadsheetApp.flush();
  const [Driver_ID,Latitude,Longitude,Speed,Timestamp]=gps.getRange('A2:E2').getValues()[0];
  const position=Driver_ID?{Driver_ID,Latitude,Longitude,Speed,Timestamp}:null;
  const res=UrlFetchApp.fetch(origin+'/cjstudents/api/sync',{
   method:'post',contentType:'application/json',headers:{'X-RezFlow-Key':key},
   payload:JSON.stringify({updates,position}),followRedirects:false,muteHttpExceptions:true
  });
  const data=JSON.parse(res.getContentText());
  if(!data.ok)throw Error(data.error||'Check the server and sheet key.');
  updates.forEach(({id,row})=>{if(tab.getRange(row,5).getValue()===id)tab.getRange(row,6).setValue(data.result[id])});
  for(const [name,table] of Object.entries(data.sheets)){
   const sheet=book.getSheetByName(name);
   const width=table[0].length;
   if(sheet.getRange(1,1,1,width).getDisplayValues()[0].join('|')!==table[0].join('|'))throw Error('Restore the headers in '+name);
   if(table.length>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),table.length-sheet.getMaxRows());
   const previous=sheet.getLastRow();
   // Treat all student-supplied content as literal text including leading "=".
   const values=table.slice(1).map(row=>row.map(v=>v==null?'':(/^[\s=+@'-]/.test(String(v))?"'":'')+String(v)));
   if(values.length)sheet.getRange(2,1,values.length,width).setNumberFormat('@').setValues(values);
   if(previous>table.length)sheet.getRange(table.length+1,1,previous-table.length,width).clearContent();
  }
 }finally{lock.releaseLock()}
}
