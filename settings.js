const DEFAULT_TEMPLATE =
  "Hey {firstName}, my name is {myName}, and I'm a {year} at {school}. " +
  "I noticed you're a SWE at {company}. I was wondering if you could refer me.";

const DEFAULT_SAME_SCHOOL_TEMPLATE =
  "Hey {firstName}, I noticed we both went to {school}! " +
  "My name is {myName} and I'm a {year} there. " +
  "I saw you're a SWE at {company} and wanted to ask if you could refer me.";

const PREVIEW_DATA = {
  firstName: 'Jane',
  theirName: 'Jane Doe',
  myName: '',
  school: '',
  year: '',
  company: 'Google',
  referralLink: '',
};

function buildPreview(template, settings) {
  return template
    .replace(/{firstName}/g,   PREVIEW_DATA.firstName)
    .replace(/{theirName}/g,   PREVIEW_DATA.theirName)
    .replace(/{myName}/g,      settings.myName    || '{myName}')
    .replace(/{school}/g,      settings.school    || '{school}')
    .replace(/{theirSchool}/g, '{theirSchool}')
    .replace(/{year}/g,        settings.year      || '{year}')
    .replace(/{company}/g,     PREVIEW_DATA.company)
    .replace(/{referralLink}/g, settings.referralLink || '{referralLink}');
}

function readForm() {
  return {
    myName:             document.getElementById('myName').value.trim(),
    school:             document.getElementById('school').value.trim(),
    year:               document.getElementById('year').value.trim(),
    referralLink:       document.getElementById('referralLink').value.trim(),
    template:           document.getElementById('template').value,
    sameSchoolTemplate: document.getElementById('sameSchoolTemplate').value,
  };
}

function updatePreview() {
  const settings = readForm();
  document.getElementById('preview').textContent = buildPreview(settings.template, settings);
  document.getElementById('sameSchoolPreview').textContent = buildPreview(settings.sameSchoolTemplate, settings);
}

function showToast() {
  const toast = document.getElementById('toast');
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2000);
}

async function loadSettings() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  document.getElementById('myName').value             = settings.myName             || '';
  document.getElementById('school').value             = settings.school             || '';
  document.getElementById('year').value               = settings.year               || '';
  document.getElementById('referralLink').value       = settings.referralLink       || '';
  document.getElementById('template').value           = settings.template           || DEFAULT_TEMPLATE;
  document.getElementById('sameSchoolTemplate').value = settings.sameSchoolTemplate || DEFAULT_SAME_SCHOOL_TEMPLATE;
  updatePreview();
}

document.addEventListener('DOMContentLoaded', () => {
  loadSettings();

  ['myName', 'school', 'year', 'referralLink', 'template', 'sameSchoolTemplate'].forEach(id => {
    document.getElementById(id).addEventListener('input', updatePreview);
  });

  document.getElementById('resetTemplate').addEventListener('click', () => {
    document.getElementById('template').value = DEFAULT_TEMPLATE;
    updatePreview();
  });

  document.getElementById('resetSameSchoolTemplate').addEventListener('click', () => {
    document.getElementById('sameSchoolTemplate').value = DEFAULT_SAME_SCHOOL_TEMPLATE;
    updatePreview();
  });

  document.getElementById('settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await chrome.storage.local.set({ settings: readForm() });
    showToast();
  });
});
