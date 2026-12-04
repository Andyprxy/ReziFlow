// Private API executable. Call through Google's authenticated scripts.run API.
function storeQuestionnaire(row) {
  const columns = ['submissionId','receivedAt','residence','intakeYear','firstName','lastName','email','phone','gender','room','returning','reservation','reason','reasonDetail'];
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const id = PropertiesService.getScriptProperties().getProperty('RESPONSE_SHEET_ID');
    const sheet = SpreadsheetApp.openById(id).getSheetByName('Responses_2027');
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    if (columns.some(name => headers.filter(header => header === name).length !== 1)) {
      throw new Error('Check response sheet headers.');
    }
    const count = sheet.getLastRow() - 1;
    const previous = count > 0 && sheet.getRange(2, headers.indexOf('submissionId') + 1, count, 1)
      .createTextFinder(row.submissionId).matchEntireCell(true).findNext();
    if (previous) {
      const saved = sheet.getRange(previous.getRow(), 1, 1, headers.length).getValues()[0];
      const identical = columns.every(name => name === 'receivedAt' ||
        String(saved[headers.indexOf(name)] ?? '') === String(row[name] ?? ''));
      return identical ? {ok:true, submissionId:row.submissionId}
        : {ok:false, code:'idempotency_conflict'};
    }
    const values = headers.map(name => columns.includes(name) ? row[name] : '');
    const result = Sheets.Spreadsheets.Values.append({values:[values]}, id, "'Responses_2027'!A1",
      {valueInputOption:'RAW', insertDataOption:'INSERT_ROWS'});
    if (result.updates?.updatedRows !== 1) throw new Error('Sheet write unconfirmed.');
    return {ok:true, submissionId:row.submissionId};
  } finally {
    lock.releaseLock();
  }
}
