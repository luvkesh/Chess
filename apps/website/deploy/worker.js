// Serves the story site under /chackmate/ on chacklate.com (and beta.chacklate.com) from this
// Worker's own static assets. It sits on a zone route in front of the Chacklate main site (Pages
// project `chacklate`), so that site is never redeployed for a story-site update. Matching files
// are served straight from the assets; anything else under /chackmate falls through to the main site.
export default {
  fetch(request) {
    return fetch(request);
  },
};
