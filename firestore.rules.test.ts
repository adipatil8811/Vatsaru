import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('firestore.rules covers all collections in firebase-blueprint.json with hardened Eight Pillars checks', () => {
  const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));
  const rules = fs.readFileSync('firestore.rules', 'utf8');

  // Verify every blueprint collection path has a corresponding match block in rules
  assert.ok(blueprint.firestore['/groupTrips/{groupTripId}']);
  assert.ok(blueprint.firestore['/groupTrips/{groupTripId}/members/{memberId}']);
  assert.ok(blueprint.firestore['/groupTrips/{groupTripId}/povs/{povId}']);
  assert.ok(blueprint.firestore['/users/{userId}/groupRefs/{groupTripId}']);

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rules, /match \/groupTrips\/\{groupTripId\}/);
  assert.match(rules, /match \/members\/\{memberId\}/);
  assert.match(rules, /match \/povs\/\{povId\}/);
  assert.match(rules, /match \/users\/\{userId\}\/groupRefs\/\{groupTripId\}/);

  // Verify validation helpers, email verification, strict keys, and immutable fields
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /isValidGroupTrip\(/);
  assert.match(rules, /isValidGroupMember\(/);
  assert.match(rules, /isValidGroupPov\(/);
  assert.match(rules, /isValidUserGroupRef\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
});
