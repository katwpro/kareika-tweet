const APPLICATIONS_SHEET_NAME = 'Applications';
const APPLICATIONS_HEADERS = [
  'Submitted At',
  'Status',
  'Name',
  'Email',
  'Inquiry Type',
  'Artist / Project / Role',
  'Music / Portfolio Link',
  'Message',
  'Decision Email Sent At'
];
const APPLICATION_COOLDOWN_SECONDS = 60;

function setupApplications() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error('Open this script from the applications Google Sheet, then run setupApplications again.');
  }

  const ownerEmail = Session.getEffectiveUser().getEmail();
  if (!ownerEmail) {
    throw new Error('Google did not provide the signed-in account email. Set OWNER_EMAIL in Script Properties before setup.');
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
      throw new Error('The Applications sheet already contains different headers. Rename or clear it before setup; existing data was not changed.');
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
  MailApp.getRemainingDailyQuota();

  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === 'sendDecisionEmail')
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('sendDecisionEmail')
    .forSpreadsheet(spreadsheet)
    .onEdit()
    .create();

  spreadsheet.toast('Applications inbox is ready. Deploy this script as a web app to receive submissions.', 'Kareika Tweet', 8);
}

function doGet() {
  return responsePage_('Kareika Tweet applications', 'This application endpoint is ready. Please submit your details from the Kareika Tweet website.', false);
}

function doPost(event) {
  const parameters = event && event.parameter ? event.parameter : {};
  if (parameters.company) {
    return responsePage_('Thank you', 'Your application has been received.', false);
  }
  if (hasOversizedFields_(parameters)) {
    return responsePage_('Some details are too long', 'Shorten the highlighted details and submit your application again.', true);
  }

  const application = {
    name: readParameter_(parameters, 'name', 100),
    email: readParameter_(parameters, 'email', 254).toLowerCase(),
    type: readParameter_(parameters, 'applicationType', 30),
    project: readParameter_(parameters, 'project', 120),
    link: readParameter_(parameters, 'links', 500),
    message: readParameter_(parameters, 'message', 2000)
  };

  if (!application.name || !application.email || !application.project || !application.message || parameters.consent !== 'yes') {
    return responsePage_('Please check your application', 'Some required details are missing. Return to the form and complete all required fields.', true);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(application.email)) {
    return responsePage_('Please check your email', 'Enter a valid email address, then submit the form again.', true);
  }
  if (!['release', 'team', 'other'].includes(application.type)) {
    return responsePage_('Please check your application', 'Select one of the available inquiry types and try again.', true);
  }
  if (application.link && !/^https?:\/\//i.test(application.link)) {
    return responsePage_('Please check your link', 'Use a full link starting with http:// or https://.', true);
  }

  const properties = PropertiesService.getScriptProperties();
  const spreadsheetId = properties.getProperty('APPLICATIONS_SPREADSHEET_ID');
  const ownerEmail = properties.getProperty('APPLICATIONS_OWNER_EMAIL');
  if (!spreadsheetId || !ownerEmail) {
    throw new Error('The applications inbox has not been initialized. Run setupApplications from the bound spreadsheet first.');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return responsePage_('Please try again', 'The inbox is busy right now. Wait a moment and submit your application again.', true);
  }

  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = 'application:' + Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, application.email)
    );
    if (cache.get(cacheKey)) {
      return responsePage_('Application already received', 'We recently received an application from this email address. Please wait a minute before trying again.', true);
    }

    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(APPLICATIONS_SHEET_NAME);
    if (!sheet) {
      throw new Error('The Applications sheet is missing. Run setupApplications again.');
    }
    sheet.appendRow([
      new Date(),
      'Pending',
      safeSheetText_(application.name),
      safeSheetText_(application.email),
      application.type,
      safeSheetText_(application.project),
      safeSheetText_(application.link),
      safeSheetText_(application.message),
      ''
    ]);
    cache.put(cacheKey, 'received', APPLICATION_COOLDOWN_SECONDS);
  } finally {
    lock.releaseLock();
  }

  try {
    MailApp.sendEmail(
      ownerEmail,
      'New Kareika Tweet application',
      'A new ' + application.type + ' application has arrived from ' + application.name + '.\n\nReview it in the private Applications Google Sheet and set its Status to Approved or Declined to send a reply.'
    );
  } catch (error) {
    console.error('The application was saved, but the team notification could not be sent: ' + error.message);
    return responsePage_('Application received', 'Your application is safely recorded. Our team notification is delayed, but we will still review it.', false);
  }

  return responsePage_('Application received', 'Thanks for reaching out. Your application is with the Kareika Tweet team, and we will contact you by email after reviewing it.', false);
}

function sendDecisionEmail(event) {
  if (!event || !event.range) {
    throw new Error('This function runs when an application Status is edited in the Google Sheet.');
  }

  const editedRange = event.range;
  const sheet = editedRange.getSheet();
  if (sheet.getName() !== APPLICATIONS_SHEET_NAME || editedRange.getColumn() > 2 || editedRange.getLastColumn() < 2) {
    return;
  }

  const firstRow = Math.max(2, editedRange.getRow());
  const lastRow = editedRange.getLastRow();
  if (firstRow > lastRow) {
    return;
  }

  for (let row = firstRow; row <= lastRow; row += 1) {
    const status = sheet.getRange(row, 2).getDisplayValue();
    const sentAtCell = sheet.getRange(row, 9);
    if (!['Approved', 'Declined'].includes(status) || sentAtCell.getValue()) {
      continue;
    }

    const [name, email, inquiryType, project] = sheet.getRange(row, 3, 1, 4).getDisplayValues()[0];
    if (!email) {
      throw new Error('The application on row ' + row + ' has no email address. No decision email was sent.');
    }

    const approved = status === 'Approved';
    const subject = approved ? 'An update from Kareika Tweet' : 'An update on your Kareika Tweet application';
    const body = approved
      ? 'Hi ' + name + ',\n\nThanks for reaching out to Kareika Tweet about ' + inquiryType + ' for ' + project + '. We would love to talk about the next steps. Reply to this email and we will take it from here.\n\nKeep your voice. Make it matter.\nKareika Tweet'
      : 'Hi ' + name + ',\n\nThank you for sharing ' + project + ' with Kareika Tweet. After reviewing your ' + inquiryType + ' application, we are unable to move forward with it right now. We appreciate you reaching out and wish you the best with your music.\n\nKareika Tweet';

    MailApp.sendEmail(email, subject, body);
    sentAtCell.setValue(new Date());
  }
}

function hasOversizedFields_(parameters) {
  const limits = {
    name: 100,
    email: 254,
    applicationType: 30,
    project: 120,
    links: 500,
    message: 2000
  };
  return Object.keys(limits).some((name) =>
    typeof parameters[name] === 'string' && parameters[name].length > limits[name]
  );
}

function readParameter_(parameters, name, maxLength) {
  const value = typeof parameters[name] === 'string' ? parameters[name].trim() : '';
  return value.length > maxLength ? '' : value;
}

function safeSheetText_(value) {
  return /^\s*[=+\-@]/.test(value) ? "'" + value : value;
}

function responsePage_(title, message, isError) {
  const accent = isError ? '#d9a441' : '#f1d34d';
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090909;color:#f7f7f4;font:16px/1.7 Arial,sans-serif}.card{width:min(520px,calc(100% - 48px));padding:36px;border:1px solid #333;background:#111}p{color:#bbb}a{color:' + accent + ';text-decoration:none;font-size:12px;letter-spacing:.1em;text-transform:uppercase}</style></head><body><main class="card"><p style="color:' + accent + ';font-size:11px;letter-spacing:.16em;text-transform:uppercase">KAREIKA TWEET</p><h1>' + title + '</h1><p>' + message + '</p><a href="https://katwpro.github.io/kareika-tweet/">Return to Kareika Tweet ↗</a></main></body></html>';
  const result = HtmlService.createHtmlOutput(
    html + '<script>window.parent.postMessage({type:"kareika-application-result",ok:' + String(!isError) + '},"*");</script>'
  )
    .setTitle(title)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  return result;
}
