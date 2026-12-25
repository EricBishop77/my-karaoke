"use client";
import dynamic from "next/dynamic";

// คิวและการตั้งค่าอยู่ใน localStorage จึง render เฉพาะฝั่งเบราว์เซอร์
const Karaoke = dynamic(() => import("@/components/Karaoke"), {
  ssr: false,
  loading: () => <p className="booting">กำลังเปิดห้อง…</p>,
});

export default function Page() {
  return <Karaoke />;
}
