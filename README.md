# Kareika Tweet

A black-and-white, canary-inspired landing page for Kareika Tweet — an independent music studio championing independent artists with quality-first release support and thoughtful promotion. Public-facing copy and interface text are in English; the site is structured for additional languages later.

## Website

The site is a static HTML/CSS/JavaScript project with responsive layouts, accessible scroll-reveal motion, and reduced-motion support. It is currently published with GitHub Pages at:

**https://katwpro.github.io/kareika-tweet/**

A GitHub Actions workflow deploys changes pushed to `main`. GitHub Pages is being kept for now as a temporary host; review GitHub Pages' usage policy before operating this as a business website.

## Application inbox setup

The application form is intentionally disabled until the private inbox is connected. It does not collect or transmit personal information while disabled. The Apps Script source is in `apps-script/Code.gs` and is designed to store submissions in a private Google Sheet, notify the sheet owner, and send an email when a reviewer changes a row's Status to `Approved` or `Declined`.

To connect it:

1. Create a Google Sheet in the account that should own and review applications, then open **Extensions → Apps Script**.
2. Replace the editor's `Code.gs` with the contents of `apps-script/Code.gs`, save, and run `setupApplications()` once. Authorize Google Sheets and Gmail access. The script creates the `Applications` tab and a private review-status dropdown.
3. In Apps Script, choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and access to **Anyone**, deploy, and copy the URL ending in `/exec`. Keep the spreadsheet private; do not share it publicly.
4. After deployment, set `APPLICATIONS_FORM_URL` in `script.js` to that `/exec` URL, commit the change, and let the site redeploy. The form stays disabled until it sees a valid Apps Script endpoint.
5. Review new rows in the Sheet. Change **Status** from `Pending` to `Approved` or `Declined` to send the matching email to the applicant.

The Apps Script runs under the Google account that deploys it. Its source contains no credentials or applicant records. Review Apps Script quotas and your privacy obligations before collecting real applicants' information. Never put applicant data or Google credentials in this public repository.
