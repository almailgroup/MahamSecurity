import { describe, expect, it } from "vitest";

import { acceptFor, checkFiles, contentTypeOf, fileNameOf, fileUrl, kindOf, kindOfKey, MessageType, messageTypeFor, uploadName } from "../files";

const MB = 1024 * 1024;

describe("attachments", () => {
  it("knows a file's kind from its type or its name", () => {
    expect(kindOf({ type: "image/png", name: "x" })).toBe("image");
    expect(kindOf({ type: "", name: "Report.PDF" })).toBe("pdf");
    expect(kindOf({ name: "voice.m4a" })).toBe("audio");
    expect(kindOf({ type: "application/zip", name: "a.zip" })).toBeNull();
    expect(kindOfKey("chat/17_clip.mov?x=1")).toBe("video");
    expect(kindOfKey("chat/17_data.csv")).toBe("file");
  });

  it("sends a type when the browser gave none", () => {
    expect(contentTypeOf({ type: "", name: "a.docx" })).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(contentTypeOf({ name: "a.jpg" })).toBe("image/jpeg");
    expect(contentTypeOf({ name: "a.zip" })).toBe("application/octet-stream");
  });

  it("checks files against each place's limits", () => {
    const pdf = (size: number) => ({ name: "a.pdf", type: "application/pdf", size });
    expect(checkFiles("support", [pdf(MB)])).toBeNull();
    expect(checkFiles("support", [pdf(MB)], 5)).toEqual({ kind: "tooMany", max: 5 });
    expect(checkFiles("notes", [pdf(6 * MB)])).toEqual({ kind: "tooBig", name: "a.pdf", maxMb: 5 });
    expect(checkFiles("notes", [{ name: "a.wav", type: "audio/wav", size: 10 }])).toEqual({ kind: "wrongType", name: "a.wav" });
    expect(checkFiles("chat", [{ name: "a.wav", type: "audio/wav", size: 10 }])).toBeNull();
    expect(checkFiles("chat", [pdf(0)])).toEqual({ kind: "tooBig", name: "a.pdf", maxMb: 30 });
    expect(checkFiles("chatGroup", [{ name: "a.png", type: "image/png", size: 10 }, { name: "b.png", type: "image/png", size: 10 }])).toEqual({ kind: "tooMany", max: 1 });
  });

  it("lists only the allowed kinds in the picker", () => {
    expect(acceptFor("notes")).toContain(".pdf");
    expect(acceptFor("notes")).not.toContain("video");
    expect(acceptFor("chat")).toContain("audio/webm");
  });

  it("chooses the message type like the old screens", () => {
    expect(messageTypeFor([], "chat")).toBe(MessageType.TEXT);
    expect(messageTypeFor(["image", "pdf"], "chat")).toBe(MessageType.MULTIPLE);
    expect(messageTypeFor(["pdf", "image"], "support")).toBe(MessageType.PDF);
    expect(messageTypeFor(["audio"], "chat")).toBe(MessageType.AUDIO);
  });

  it("builds safe addresses and names", () => {
    expect(fileNameOf("support/17_my%20report.pdf?sig=1")).toBe("17_my report.pdf");
    expect(fileUrl("https://files.example/", "/chat/a.png")).toBe("https://files.example/chat/a.png");
    expect(fileUrl("https://files.example", "https://other.example/a.png")).toBe("https://other.example/a.png");
    expect(fileUrl("https://files.example", "javascript:alert(1)")).toBeNull();
    expect(fileUrl("https://files.example", "../secret")).toBeNull();
    expect(uploadName("my report (final).pdf")).toBe("my_report_final_.pdf");
    expect(uploadName("")).toBe("file");
  });
});
