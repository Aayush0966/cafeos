import assert from "node:assert/strict";
import test from "node:test";
import { inviteConfigured, inviteMatches } from "../../src/lib/invite.ts";

test("signup stays closed when no invite code is configured", () => {
  assert.equal(inviteConfigured(""), false);
  assert.equal(inviteMatches("anything", ""), false);
});

test("only the configured invite code opens owner setup", () => {
  assert.equal(inviteConfigured("kiln-setup"), true);
  assert.equal(inviteMatches("kiln-setup", "kiln-setup"), true);
  assert.equal(inviteMatches(" kiln-setup ", "kiln-setup"), true);
  assert.equal(inviteMatches("wrong", "kiln-setup"), false);
  assert.equal(inviteMatches("", "kiln-setup"), false);
  assert.equal(inviteMatches(null, "kiln-setup"), false);
});
