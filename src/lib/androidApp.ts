// Detects the Android app (a Trusted Web Activity, package top.chronomap.app).
// Chrome sets the referrer to android-app://<package> on the first page it opens, and the
// app's start URL also carries ?source=android-app. Later pages have neither, so the result
// is kept in sessionStorage, which belongs to that tab only and never reaches normal Chrome tabs.
const KEY = 'chronomap-android-app';

export function isAndroidAppLaunch(referrer: string, search: string): boolean {
  return /^android-app:\/\/top\.chronomap\.app(\/|$)/.test(referrer)
    || new URLSearchParams(search).get('source') === 'android-app';
}

function detect(): boolean {
  if (typeof window === 'undefined') return false;
  const launched = isAndroidAppLaunch(document.referrer, window.location.search);
  try {
    if (launched) sessionStorage.setItem(KEY, '1');
    return launched || sessionStorage.getItem(KEY) === '1';
  } catch {
    return launched; // storage blocked
  }
}

export const inAndroidApp = detect();

// Links to the Play listing make no sense inside the app itself: pages mark them with
// data-hide-in-app, and page.css hides them under this class.
if (inAndroidApp && typeof document !== 'undefined') {
  document.documentElement.classList.add('android-app');
}

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=top.chronomap.app';
