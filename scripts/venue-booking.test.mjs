import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingWhatsApp, serviceDescription } from "../src/lib/services.ts";

test("photo credits are separate from service paragraphs", () => {
  assert.deepEqual(serviceDescription("Primeiro parágrafo.\r\n\r\nSegundo parágrafo.\n Foto: Wikimedia Commons"), {
    paragraphs: ["Primeiro parágrafo.", "Segundo parágrafo."], credits: ["Foto: Wikimedia Commons"],
  });
});

const booking = { id: "RES-1", name: "Cliente Teste", customerPhone: "900000000", service: "Corte + barba", startsAt: "2026-12-12T09:00:00Z" };

test("WhatsApp routes the appointment to the venue with the booking details", () => {
  const url = new URL(bookingWhatsApp("+244 923 000 111", booking));
  assert.equal(url.origin + url.pathname, "https://wa.me/244923000111");
  const text = url.searchParams.get("text");
  for (const value of ["RES-1", "Cliente Teste", "900000000", "Corte + barba", "Luanda", "10:00"]) assert.ok(text.includes(value));
});

test("WhatsApp forwarding is disabled without a valid number", () => {
  for (const phone of [null, "", "123"]) assert.equal(bookingWhatsApp(phone, booking), null);
});
