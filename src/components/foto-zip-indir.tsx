"use client"

import { useState } from "react"
import JSZip from "jszip"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

// Tüm fotoğrafları fiş no isimleriyle ZIP olarak indirir. ZIP TARAYICIDA kurulur:
// fotoğraflar depodan doğrudan (aynı anda birkaç tane) çekilir. Eskiden sunucu
// (/raporlar/fotolar-zip) hepsini tek tek indirip paketliyordu → yüzlerce MB'ta
// Vercel süre sınırına takılıyordu (504), süre yetse de yanıt 4,5 MB'ı geçemezdi ve
// sorgu 1000 satırda kesiliyordu.
const SAYFA = 1000 // PostgREST tek seferde en çok bu kadar satır verir
const ESZAMANLI = 6

type Satir = { dosya_yolu: string; is_kaydi: { servis_no: string | null } | null }

// Dosya adında sorun çıkaracak karakterleri temizle; "-" gibi anlamsız fiş → "fissiz"
function tabanAd(servisNo: string | null | undefined) {
  const t = (servisNo ?? "").trim().replace(/[\\/:*?"<>|]+/g, "_")
  return /^[-_\s]*$/.test(t) ? "fissiz" : t
}

export function FotoZipIndir({ adet }: { adet: number }) {
  const [durum, setDurum] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [calisiyor, setCalisiyor] = useState(false)

  async function indir() {
    setCalisiyor(true)
    setHata(null)
    // İndirme sürerken sekme kapatılır/başka sayfaya geçilirse uyar (yarım kalmasın)
    const ayrilma = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", ayrilma)
    try {
      const supabase = createClient()

      // 1) Fotoğraf listesi — 1000'lik sayfalarla (aksi halde ilk 1000'de kesilir)
      setDurum("Liste alınıyor…")
      const liste: Satir[] = []
      for (let bas = 0; ; bas += SAYFA) {
        const { data, error } = await supabase
          .from("foto")
          .select("dosya_yolu, is_kaydi:is_kaydi_id ( servis_no )")
          .order("id")
          .range(bas, bas + SAYFA - 1)
        if (error) throw new Error("Liste alınamadı: " + error.message)
        liste.push(...((data ?? []) as Satir[]))
        if (!data || data.length < SAYFA) break
      }
      if (liste.length === 0) {
        setDurum(null)
        setHata("İndirilecek fotoğraf yok.")
        return
      }

      // 2) Dosya adları (fiş no, aynı fişte -2, -3…) — indirme sırasından bağımsız
      const sayac = new Map<string, number>()
      const isler = liste.map((f) => {
        const ext = f.dosya_yolu.split(".").pop() || "jpg"
        const taban = tabanAd(f.is_kaydi?.servis_no)
        const n = (sayac.get(taban) ?? 0) + 1
        sayac.set(taban, n)
        return { yol: f.dosya_yolu, ad: n === 1 ? `${taban}.${ext}` : `${taban}-${n}.${ext}` }
      })

      // 3) Depodan indir (aynı anda ESZAMANLI tane) → ZIP'e ekle
      const zip = new JSZip()
      const eksik: string[] = []
      let biten = 0
      let sira = 0
      const goster = () =>
        setDurum(`Fotoğraflar indiriliyor: ${biten} / ${isler.length} (%${Math.floor((biten / isler.length) * 100)})`)
      goster()
      async function isci() {
        while (sira < isler.length) {
          const is = isler[sira++]
          let blob: Blob | null = null
          for (let deneme = 0; deneme < 2 && !blob; deneme++) {
            const { data } = await supabase.storage.from("foto").download(is.yol)
            blob = data
          }
          if (blob) zip.file(is.ad, blob)
          else eksik.push(`${is.ad}  (${is.yol})`)
          biten++
          goster()
        }
      }
      await Promise.all(Array.from({ length: ESZAMANLI }, isci))
      if (eksik.length > 0) {
        zip.file("_INDIRILEMEYENLER.txt", eksik.join("\r\n"))
      }

      // 4) ZIP'i oluştur ve indir (JPEG zaten sıkışık → sıkıştırmasız, hızlı)
      const cikti = await zip.generateAsync({ type: "blob", compression: "STORE" }, (m) =>
        setDurum(`ZIP hazırlanıyor… %${Math.floor(m.percent)}`)
      )
      const bugun = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" })
      const url = URL.createObjectURL(cikti)
      const a = document.createElement("a")
      a.href = url
      a.download = `name-teknik-fotograflar-${bugun}.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)

      const mbBoyut = (cikti.size / 1024 / 1024).toFixed(0)
      setDurum(`İndirildi: ${isler.length - eksik.length} fotoğraf, ${mbBoyut} MB.`)
      if (eksik.length > 0) {
        setHata(
          `${eksik.length} fotoğraf indirilemedi (listesi ZIP içinde _INDIRILEMEYENLER.txt). Silmeden önce tekrar deneyin.`
        )
      }
    } catch (e) {
      setDurum(null)
      setHata(e instanceof Error ? e.message : "İndirme başarısız.")
    } finally {
      window.removeEventListener("beforeunload", ayrilma)
      setCalisiyor(false)
    }
  }

  return (
    <div className="grid gap-1">
      <Button type="button" variant="outline" size="sm" onClick={indir} disabled={calisiyor || adet === 0}>
        {calisiyor ? "İndiriliyor…" : "Tüm fotoğrafları indir (ZIP)"}
      </Button>
      {durum && <p className="text-xs text-muted-foreground" role="status">{durum}</p>}
      {hata && <p className="text-xs text-destructive" role="alert">{hata}</p>}
    </div>
  )
}
