import { it, expect, vi } from "vitest";
import {
  createSecretaryWebhook,
  incomingMessage,
  incomingUazapi,
} from "../../supabase/functions/_shared/secretary-webhook";
const token = "fake-webhook-token-".repeat(3);
it("passes only AR quote ids for both voice and text and flags malformed references", () => {
  const sender = "5511999999999@s.whatsapp.net";
  const read = (patch = {}, instance = "secretaria-andrade-ribeiro") => incomingUazapi({
    EventType: "messages", instanceName: instance, message: {
      sender, chatid: sender, fromMe: false, isGroup: false, messageid: "evt",
      text: "Liguei", quoted: "owner:abc", ...patch,
    },
  }, instance);
  expect(read()).toMatchObject({ p_reply_to: "owner:abc", p_body: "Liguei" });
  expect(read({ quoted: "", messageType: "AudioMessage",
    content: { contextInfo: { stanzaID: "abc", quotedMessage: "private" } } })).toEqual({
    p_phone: "5511999999999", p_instance: "secretaria-andrade-ribeiro", p_event_id: "evt",
    p_audio: true, p_reply_to: "abc",
  });
  expect(read({ quoted: "bad id" })).toMatchObject({ p_reply_to: "!invalid" });
  expect(read({}, "other")).not.toHaveProperty("p_reply_to");
});
it("accepts only targeted thumbs on personal AR messages", () => {
  const instance = "secretaria-andrade-ribeiro";
  const sender = "5511999999999@s.whatsapp.net";
  const read = (patch = {}) => incomingUazapi({
    EventType: "messages", instanceName: instance,
    message: { sender, chatid: sender, fromMe: false, isGroup: false, messageid: "evt1",
      messageType: "ReactionMessage", reaction: "prompt1", text: "👍", ...patch },
  }, instance);
  const expected = { p_instance: instance, p_phone: "5511999999999", p_event_id: "evt1", p_thumb_target: "prompt1" };
  expect(read()).toEqual(expected);
  expect(read({ text: "👍🏽" })).toEqual(expected);
  expect(read({ reaction: "", content: { key: { id: "prompt1" }, text: "👍" } })).toEqual(expected);
  for (const patch of [{ text: "" }, { text: "❤️" }, { reaction: "" }, { fromMe: true },
    { isGroup: true }, { wasSentByApi: true }, { content: { key: { id: "other" } } },
    { content: { text: "" } }, { messageType: "Conversation", reaction: "" }])
    expect(read(patch)).toBeNull();
});
it("only passes a direct AR voice reference without keys or captions", () => {
  const instance = "secretaria-andrade-ribeiro";
  const sender = "5511999999999@s.whatsapp.net";
  const message = { sender, chatid: sender, fromMe: false, isGroup: false, messageid: "a-1",
    messageType: "AudioMessage", text: "SIM", content: { seconds: 28, mediaKey: "secret" } };
  const read = (patch = {}, name = instance) => incomingUazapi({
    EventType: "messages", instanceName: name, message: { ...message, ...patch },
  }, name);
  expect(read()).toEqual({ p_phone: "5511999999999", p_instance: instance, p_event_id: "a-1", p_audio: true });
  for (const patch of [{ isGroup: true }, { fromMe: true }, { wasSentByApi: true },
    { content: { seconds: 91 } }, { content: { viewOnce: true } }]) expect(read(patch)).toBeNull();
  expect(read({ text: "" }, "other")).toBeNull();
});
const payload = {
  instance: "test",
  event: "messages.upsert",
  data: {
    key: { fromMe: false, id: "event-1", remoteJid: "5511999999999@s.whatsapp.net" },
    message: { conversation: "ACEITAR TESTCODE" },
  },
};
it("resolves only personal inbound sender identity and keeps offer codes unchanged", () => {
  expect(incomingMessage(payload, "test")).toEqual({
    p_instance: "test",
    p_phone: "5511999999999",
    p_event_id: "event-1",
    p_body: "ACEITAR TESTCODE",
  });
  expect(incomingMessage({ ...payload, instance: "other" }, "test")).toBeNull();
  expect(
    incomingMessage(
      {
        ...payload,
        data: { ...payload.data, key: { ...payload.data.key, remoteJid: "123@g.us" } },
      },
      "test",
    ),
  ).toBeNull();
  expect(
    incomingMessage(
      { ...payload, data: { ...payload.data, key: { ...payload.data.key, fromMe: true } } },
      "test",
    ),
  ).toBeNull();
});
it("blocks Uazapi groups and API echoes", () => {
  const p = {
    EventType: "messages",
    instanceName: "test",
    message: {
      fromMe: false,
      isGroup: false,
      wasSentByApi: false,
      sender: "5511999999999@s.whatsapp.net",
      chatid: "5511999999999@s.whatsapp.net",
      messageid: "event-2",
      text: "RECUSAR TESTCODE",
    },
  };
  expect(incomingUazapi(p, "test")?.p_phone).toBe("5511999999999");
  expect(incomingUazapi({ ...p, message: { ...p.message, isGroup: true } }, "test")).toBeNull();
  expect(
    incomingUazapi({ ...p, message: { ...p.message, wasSentByApi: true } }, "test"),
  ).toBeNull();
});
it("handles AR direct LID replies without accepting groups, bots or conflicting senders", () => {
  const instanceName = "secretaria-andrade-ribeiro";
  const parse = (extra = {}, instance = instanceName) => incomingUazapi({
    EventType: "messages", instanceName: instance,
    message: { sender: "123456789012345@lid", chatid: "554199999999@s.whatsapp.net",
      fromMe: false, isGroup: false, text: "SIM", messageid: "test", ...extra },
  }, instance);
  expect(parse()?.p_phone).toBe("554199999999");
  expect(parse({}, "other")).toBeNull();
  for (const change of [{isGroup:true},{wasSentByApi:true},{fromMe:true},{chatid:"123@lid"},
    {chatid:"123@g.us"},{sender_pn:"554188888888@s.whatsapp.net"},{sender:"invalid"}])
    expect(parse(change)).toBeNull();
});
it("authenticates before accepting provider events and returns bridge response", async () => {
  const receive = vi.fn(async () => ({ status: "accepted" }));
  const handler = createSecretaryWebhook({
    load: async (t) => (t === token ? { provider: "evolution", instance: "test" } : null),
    receive,
  });
  expect(
    (
      await handler(
        new Request("https://example.invalid", { method: "POST", body: JSON.stringify(payload) }),
      )
    ).status,
  ).toBe(401);
  const res = await handler(
    new Request("https://example.invalid", {
      method: "POST",
      headers: { "x-hub-secret": token },
      body: JSON.stringify(payload),
    }),
  );
  expect(await res.json()).toEqual({ status: "accepted" });
  expect(receive).toHaveBeenCalledTimes(1);
});
it("rejects oversized streamed bodies without executing a command", async () => {
  const receive = vi.fn();
  const handler = createSecretaryWebhook({
    load: async () => ({ provider: "uazapi", instance: "test" }),
    receive,
  });
  const res = await handler(
    new Request("https://example.invalid?token=" + token, {
      method: "POST",
      body: "x".repeat(32769),
    }),
  );
  expect(res.status).toBe(413);
  expect(receive).not.toHaveBeenCalled();
});
