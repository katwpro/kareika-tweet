# Kareika Tweet

A black-and-white, canary-inspired landing page for Kareika Tweet — an independent music studio championing independent artists with quality-first release support and thoughtful promotion. Public-facing copy and interface text are in English; the site is structured for additional languages later.

## Website

The site is a static HTML/CSS/JavaScript project with responsive layouts, accessible scroll-reveal motion, and reduced-motion support. It is currently published with GitHub Pages at:

**https://katwpro.github.io/kareika-tweet/**

A GitHub Actions workflow deploys changes pushed to `main`. GitHub Pages is being kept for now as a temporary host; review GitHub Pages' usage policy before operating this as a business website.

## Application inbox setup

The application form is connected to a private Google Sheets inbox and shows submission confirmation on the page without opening a separate response tab. After changing `Code.gs`, update the existing Apps Script web app deployment (**Deploy → Manage deployments → Edit → New version → Deploy**) so the endpoint returns the in-page confirmation message; the `/exec` URL stays the same. It does not collect or transmit personal information while disabled. The Apps Script source in `apps-script/` stores submissions in a private Google Sheet, notifies the sheet owner, and sends an email when a reviewer changes a row's Status to `Approved` or `Declined`.

1. Sign in to **katwpro@gmail.com**, then open [script.google.com/home/start](https://script.google.com/home/start) and create a new Apps Script project.
2. In the editor, replace `Code.gs` with [`apps-script/Code.gs`](apps-script/Code.gs). Add a second script file using **+ → Script**, name it `StandaloneSetup`, and paste in [`apps-script/StandaloneSetup.gs`](apps-script/StandaloneSetup.gs). Save the project.
3. Select `createApplicationsInbox` in the function list and click **Run**. Review and allow the requested Google Sheets and permission to send email. The run log will show a link to the private spreadsheet it created; keep that spreadsheet private.
4. Choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and **Who has access** to **Anyone**, then deploy and copy the URL ending in `/exec`.
5. The deployed `/exec` URL is connected in `script.js`. Keep it in the public repository only because it is a public form endpoint; no credentials or applicant records belong in the repository.
6. Review new rows in the private Google Sheet. Change **Status** from `Pending` to `Approved` or `Declined` to email the applicant.

The Apps Script runs under the Google account that deploys it. Its source contains no credentials or applicant records. Review Apps Script quotas and your privacy obligations before collecting applicants' personal information. Never put applicant data or Google credentials in this public repository.
