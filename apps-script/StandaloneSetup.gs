function createApplicationsInbox() {
  let spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    spreadsheet = SpreadsheetApp.create('Kareika Tweet — Applications');
  }

  const ownerEmail = Session.getEffectiveUser().getEmail();
  if (!ownerEmail) {
    throw new Error('Google did not provide the signed-in account email. Confirm you are using the intended Google account, then try again.');
  }

  let sheet = spreadsheet.getSheetByName(APPLICATIONS_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(APPLICATIONS_SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, APPLICATIONS_HEADERS.length).setValues([APPLICATIONS_HEADERS]);
  } else {
    const existingHeaders = sheet.getRange(1, 1, 1, APPLICATIONS_HEADERS.length).getDisplayValues()[0];
    if (APPLICATIONS_HEADERS.some((header, index) => existingHeaders[index] !== header)) {
      throw new Error('The Applications sheet already contains different headers. No existing data was changed.');
    }
  }

  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, APPLICATIONS_HEADERS.length).setFontWeight('bold');
  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Pending', 'Approved', 'Declined'], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, 2, sheet.getMaxRows() - 1, 1).setDataValidation(statusRule);

  const properties = PropertiesService.getScriptProperties();
  properties.setProperty('APPLICATIONS_SPREADSHEET_ID', spreadsheet.getId());
  properties.setProperty('APPLICATIONS_OWNER_EMAIL', ownerEmail);
  GmailApp.getRemainingDailyQuota();

  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === 'sendDecisionEmail')
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('sendDecisionEmail')
    .forSpreadsheet(spreadsheet)
    .onEdit()
    .create();

  Logger.log('Private application spreadsheet: ' + spreadsheet.getUrl());
  return spreadsheet.getUrl();
}
