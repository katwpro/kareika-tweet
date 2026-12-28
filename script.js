const APPLICATIONS_FORM_URL = 'https://script.google.com/macros/s/AKfycbzWfW7nOAtO8RPZOqu8GTfwk5RtwRA7tBaYPE4P5VlqAfXMaU5Pc7W_YS0p7UmiPPSmGw/exec';

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));
document.querySelector('#year').textContent = new Date().getFullYear();

const applicationForm = document.querySelector('#application-form');
const applicationButton = applicationForm.querySelector('.form-submit');
const formNote = document.querySelector('#form-note');
let applicationEndpointReady = false;

applicationForm.addEventListener('submit', (event) => {
  if (!applicationEndpointReady) {
    event.preventDefault();
    formNote.textContent = 'Applications are not being sent yet. The form will open once the private inbox is connected.';
  }
});

try {
  const endpoint = new URL(APPLICATIONS_FORM_URL);
  const isAppsScriptEndpoint = endpoint.protocol === 'https:'
    && endpoint.hostname === 'script.google.com'
    && /^\/macros\/s\/[^/]+\/exec$/.test(endpoint.pathname);

  if (isAppsScriptEndpoint) {
    applicationForm.action = endpoint.href;
    applicationEndpointReady = true;
    applicationButton.disabled = false;
    applicationButton.innerHTML = 'Send your application <span aria-hidden="true">↗</span>';
    formNote.textContent = 'Your details will be sent securely to the Kareika Tweet review team. You will see a confirmation after submitting.';
  }
} catch (error) {
  if (APPLICATIONS_FORM_URL !== '') {
    console.error('The application form endpoint is invalid.', error);
  }
}
