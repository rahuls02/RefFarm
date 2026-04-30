const DEFAULT_TEMPLATE =
  "Hi {theirName}, my name is {myName}, and I'm a {year} at {school}. " +
  "I noticed you're a SWE at {company}. I was wondering if you could refer me. " +
  "Here's the link: {referralLink}";

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') {
    chrome.storage.local.set({
      settings: {
        myName: '',
        school: '',
        year: '',
        referralLink: '',
        template: DEFAULT_TEMPLATE,
      },
      history: [],
    });
  }
});
