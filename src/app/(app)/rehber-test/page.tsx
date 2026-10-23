"use client"

// GEÇİCİ TEŞHİS SAYFASI — One UI 9 (Android 17) Samsung'larda "Rehberden seç" kişi
// seçildiği hâlde boş dönüyor. Bu sayfa rehberi farklı alan kombinasyonlarıyla açar ve
// tarayıcının döndürdüğünü MASKELİ gösterir (ad/numara değil, yalnız verinin şekli).
// Hiçbir şey kaydetmez/göndermez. Teşhis bitince silinecek.
import { useEffect, useState } from "react"

type Rehber = {
  select: (alanlar: string[], o?: { multiple?: boolean }) => Promise<unknown>
  getProperties?: () => Promise<string[]>
}

const DENEMELER: { ad: string; alanlar: string[]; coklu?: boolean }[] = [
  { ad: "1) Ad + telefon", alanlar: ["name", "tel"] },
  { ad: "2) Sadece telefon", alanlar: ["tel"] },
  { ad: "3) Sadece ad", alanlar: ["name"] },
  { ad: "4) Ad + telefon (çoklu seçim)", alanlar: ["name", "tel"], coklu: true },
]

// "Ahmet Yılmaz" → "Ah… (12)" ; "+90 532 111 22 33" → "+9… (17)"
function maskele(v: unknown): unknown {
  if (typeof v === "string") return v ? `${v.slice(0, 2)}… (${v.length})` : "(boş metin)"
  if (Array.isArray(v)) return v.map(maskele)
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v)) o[k] = maskele(x)
    return o
  }
  return v === undefined ? "(undefined)" : v
}

export default function RehberTest() {
  const [kayit, setKayit] = useState<string[]>([])
  const ekle = (s: string) => setKayit((k) => [...k, s])

  useEffect(() => {
    const nav = navigator as Navigator & { contacts?: Rehber }
    const satirlar = [
      `Tarayıcı: ${navigator.userAgent}`,
      `navigator.contacts var mı: ${nav.contacts ? "EVET" : "HAYIR"}`,
      `ContactsManager var mı: ${"ContactsManager" in window ? "EVET" : "HAYIR"}`,
    ]
    setKayit(satirlar)
    nav.contacts
      ?.getProperties?.()
      .then((p) => ekle(`Desteklenen alanlar: ${JSON.stringify(p)}`))
      .catch((e) => ekle(`getProperties HATA: ${e?.name} ${e?.message}`))
  }, [])

  async function dene(d: (typeof DENEMELER)[number]) {
    const nav = navigator as Navigator & { contacts?: Rehber }
    if (!nav.contacts) return ekle(`${d.ad}: navigator.contacts YOK`)
    const t0 = performance.now()
    try {
      const sonuc = await nav.contacts.select(d.alanlar, { multiple: !!d.coklu })
      const sure = Math.round(performance.now() - t0)
      const tur = Array.isArray(sonuc) ? `dizi, ${sonuc.length} öğe` : typeof sonuc
      ekle(`${d.ad} → ${sure} ms, ${tur}: ${JSON.stringify(maskele(sonuc))}`)
    } catch (e) {
      const sure = Math.round(performance.now() - t0)
      const err = e as { name?: string; message?: string }
      ekle(`${d.ad} → ${sure} ms, HATA: ${err?.name} — ${err?.message}`)
    }
  }

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(kayit.join("\n"))
      ekle("(Sonuçlar panoya kopyalandı)")
    } catch {
      ekle("(Kopyalanamadı — ekran görüntüsü alın)")
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <div>
        <h1 className="text-lg font-semibold">Rehber testi</h1>
        <p className="text-sm text-muted-foreground">
          Butonlara sırayla basın; her birinde rehberden <b>aynı kişiyi</b> seçin. Sonra
          &quot;Sonuçları kopyala&quot;ya basıp yapıştırın ya da ekran görüntüsü alın. Ad ve numaralar
          maskelenir, hiçbir şey kaydedilmez.
        </p>
      </div>
      <div className="grid gap-2">
        {DENEMELER.map((d) => (
          <button
            key={d.ad}
            type="button"
            onClick={() => dene(d)}
            className="rounded-lg border border-primary/40 bg-accent px-3 py-2.5 text-left text-sm font-semibold text-primary"
          >
            {d.ad}
          </button>
        ))}
        <button
          type="button"
          onClick={kopyala}
          className="rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Sonuçları kopyala
        </button>
      </div>
      <pre className="whitespace-pre-wrap break-all rounded-lg border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">
        {kayit.join("\n")}
      </pre>
    </div>
  )
}
