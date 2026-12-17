"use client"

import { useState, type ComponentProps } from "react"
import Link from "next/link"

// Çok bağlantılı ekranlar (iş listesi, firma menüsü, filtre düğmeleri) için Link.
// next/link, ekranda GÖRÜNEN her bağlantıyı önden ister; 50 satırlık listede bu her
// açılışta ~50 boşuna istek demekti (Ara 2026: veritabanı isteklerinin %73'ü).
// Burada önden yükleme yalnız fare üstüne gelince / parmak değince başlar.
export function NiyetLink({
  onPointerEnter,
  ...kalan
}: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [niyet, setNiyet] = useState(false)
  return (
    <Link
      {...kalan}
      prefetch={niyet ? null : false}
      onPointerEnter={(e) => {
        setNiyet(true)
        onPointerEnter?.(e)
      }}
    />
  )
}
