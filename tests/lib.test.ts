import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeLyrics, lineAt, parseLrc } from "../lib/lrc.ts";
import { decodeEntities, formatTime, parseDuration, parseVideoId } from "../lib/youtube.ts";

test("parseVideoId รับลิงก์ได้ทุกแบบ", () => {
  const id = "dQw4w9WgXcQ";
  for (const url of [
    `https://www.youtube.com/watch?v=${id}&list=abc`,
    `https://youtu.be/${id}?si=xyz`,
    `youtube.com/shorts/${id}`,
    `https://music.youtube.com/watch?v=${id}`,
    `https://m.youtube.com/watch?app=desktop&v=${id}`,
    `https://www.youtube.com/embed/${id}`,
  ])
    assert.equal(parseVideoId(url), id, url);
  for (const bad of ["", "ก่อนฤดูฝน", "hello world", `https://evil.com/watch?v=${id}`, "youtube.com/watch?v=short"])
    assert.equal(parseVideoId(bad), null, bad);
});

test("เวลาและ entities", () => {
  assert.equal(parseDuration("PT4M13S"), 253);
  assert.equal(parseDuration("PT1H2S"), 3602);
  assert.equal(formatTime(253), "4:13");
  assert.equal(formatTime(3602), "1:00:02");
  assert.equal(formatTime(NaN), "0:00");
  assert.equal(decodeEntities("A &amp;lt; &#39;B&#39;"), "A &lt; 'B'");
});

test("parseLrc: เวลาซ้ำ, offset, บรรทัดว่างเป็นจุดจบ", () => {
  const lines = parseLrc("[ti:x]\n[offset:500]\n[00:10.50][00:20.50]ฮุก\n[00:12.50]\n[00:15.00]ท่อนสอง");
  assert.deepEqual(lines, [
    { time: 10, end: 12, text: "ฮุก" },
    { time: 14.5, end: 20, text: "ท่อนสอง" },
    { time: 20, end: 28, text: "ฮุก" },
  ]);
  assert.equal(lineAt(lines, 5), -1);
  assert.equal(lineAt(lines, 13), 0);
  assert.equal(lineAt(lines, 99), 2);
});

test("decodeLyrics อ่าน UTF-8 และ windows-874", () => {
  assert.equal(decodeLyrics(new TextEncoder().encode("รัก").buffer as ArrayBuffer), "รัก");
  assert.equal(decodeLyrics(new Uint8Array([0xc3, 0xd1, 0xa1]).buffer), "รัก");
});
