import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { CEREZ_SANIYE, CIHAZ_CEREZ_ONEK } from "@/lib/guvenlik-sabit"

// Her istekte oturumu tazeler ve giriş yapmamış kullanıcıyı /giris'e yönlendirir.
// Korumasız (herkese açık) yollar: /giris ve Next.js iç dosyaları.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const isAuthRoute =
    request.nextUrl.pathname.startsWith("/giris") ||
    request.nextUrl.pathname.startsWith("/kayit")

  // Oturumu tazeler ve belirtecin imzasını BURADA doğrular (her istekte Supabase'e
  // gidiş geliş yok). Bu yalnız ön kapıdır: asıl kontrolü sayfalar getKullanici()
  // ile, veriyi de veritabanı kuralları yapar.
  const { data: kimlik } = await supabase.auth.getClaims()
  let girisli = !!kimlik?.claims
  // Giriş sayfasında Supabase'e SOR: oturumu iptal edilmiş ama belirteci henüz
  // dolmamış kişi yoksa "/" ile "/giris" arasında sonsuz döngüye girer.
  if (girisli && isAuthRoute) {
    const { data } = await supabase.auth.getUser()
    girisli = !!data.user
  }

  // /takip herkese açık (müşteri takip portalı) — oturum gerekmez.
  // /sifre-yenile: e-postadaki bağlantıyla OTURUMSUZ gelinir; bağlantı doğrulanınca
  // oturum açılır ama kişi sayfada kalmalı (bu yüzden isAuthRoute DEĞİL).
  const isPublicRoute =
    isAuthRoute ||
    request.nextUrl.pathname.startsWith("/takip") ||
    request.nextUrl.pathname.startsWith("/sifre-yenile")

  if (!girisli && !isPublicRoute) {
    // Oturum yoksa giriş sayfasına yönlendir.
    const url = request.nextUrl.clone()
    url.pathname = "/giris"
    return NextResponse.redirect(url)
  }

  if (girisli && isAuthRoute) {
    // Zaten giriş yapmışsa giriş sayfasından ana sayfaya gönder.
    const url = request.nextUrl.clone()
    url.pathname = "/"
    return NextResponse.redirect(url)
  }

  // Güvenilir cihaz çerezlerinin süresini her istekte yenile (kayan süre): kullanılan
  // cihazda yönetici doğrulaması bir daha sorulmaz. Doğrulamayı DB yapar; bu yalnız süre.
  for (const c of request.cookies.getAll()) {
    if (!c.name.startsWith(CIHAZ_CEREZ_ONEK)) continue
    supabaseResponse.cookies.set(c.name, c.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: CEREZ_SANIYE,
    })
  }

  return supabaseResponse
}
