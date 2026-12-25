"use client";
import { useEffect, useState } from "react";

/** useState ที่จำค่าไว้ใน localStorage (ใช้ในคอมโพเนนต์ที่ render ฝั่ง client เท่านั้น) */
export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : (JSON.parse(saved) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // พื้นที่เต็มหรือโหมดส่วนตัว: ใช้งานต่อได้ แค่ไม่จำค่า
    }
  }, [key, value]);
  return [value, setValue] as const;
}
