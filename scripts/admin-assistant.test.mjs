import assert from "node:assert/strict";
import { test } from "node:test";
import { movementActions, proposeMovement } from "../src/lib/admin-assistant.ts";

const ana = { id: "booking-1", kind: "booking", title: "Ana Maria", status: "pending", has_phone: true, has_venue_phone: true };

test("a command proposes one currently valid action without executing it", () => {
  assert.deepEqual(proposeMovement("Confirma a marcação da Ana", [ana]), { item: ana, action: "booking_confirm" });
  assert.equal(proposeMovement("Confirma a marcação da Ana", [ana, { ...ana, id: "booking-2" }]), null);
  assert.equal(proposeMovement("Confirma a marcação da Ana", [{ ...ana, status: "cancelled" }]), null);
  assert.ok(movementActions(ana).includes("message_venue"));
});
