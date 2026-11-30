import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAndroidAppLaunch } from '../src/lib/androidApp';

test('isAndroidAppLaunch recognises the app referrer and the start URL', () => {
  assert.equal(isAndroidAppLaunch('android-app://top.chronomap.app/', ''), true);
  assert.equal(isAndroidAppLaunch('android-app://top.chronomap.app', ''), true);
  assert.equal(isAndroidAppLaunch('', '?source=android-app'), true);
});

test('isAndroidAppLaunch ignores the web and other apps', () => {
  assert.equal(isAndroidAppLaunch('', ''), false);
  assert.equal(isAndroidAppLaunch('https://www.google.com/', '?source=newsletter'), false);
  assert.equal(isAndroidAppLaunch('android-app://com.google.android.gm/', ''), false);
  assert.equal(isAndroidAppLaunch('android-app://top.chronomap.app.fake/', ''), false);
});
