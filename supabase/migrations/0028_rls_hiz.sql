-- ============================================================================
-- 0028 : RLS hız düzeltmesi — yetki kontrolü SATIR BAŞINA değil SORGU BAŞINA bir kez
-- ----------------------------------------------------------------------------
-- yonetici_mi() ve auth.uid() kurallarda çıplak yazılınca Postgres bunları okunan
-- HER satır için yeniden çalıştırıyordu (3.149 iş = 3.149 kez profil + ayar + oturum
-- sorgusu). İş listesi ortalama ~1,1 sn, en kötü ~8 sn sürüyordu.
-- Ölçüm (aynı arama, 490 sonuç): önce 599 ms, sonra 13 ms.
--
-- (select ...) içine alınınca değer sorgu başında bir kez hesaplanır (InitPlan).
-- YETKİLER DEĞİŞMEZ: koşullar birebir aynıdır, yalnız hesaplanma sayısı düşer.
-- Yeni RLS kuralı yazarken de her zaman (select yonetici_mi()) / (select auth.uid()) kullan.
-- ============================================================================

alter policy is_kaydi_select on public.is_kaydi
  using ((select public.yonetici_mi()) or olusturan_id = (select auth.uid()));

alter policy is_kaydi_update on public.is_kaydi
  using ((select public.yonetici_mi()) or olusturan_id = (select auth.uid()))
  with check ((select public.yonetici_mi()) or olusturan_id = (select auth.uid()));

alter policy is_kaydi_delete on public.is_kaydi
  using ((select public.yonetici_mi()));

alter policy profil_select_self on public.kullanici_profil
  using (id = (select auth.uid()) or (select public.yonetici_mi()));

alter policy foto_select on public.foto
  using (exists (
    select 1 from public.is_kaydi k
     where k.id = foto.is_kaydi_id
       and ((select public.yonetici_mi()) or k.olusturan_id = (select auth.uid()))
  ));

alter policy foto_delete on public.foto
  using (exists (
    select 1 from public.is_kaydi k
     where k.id = foto.is_kaydi_id
       and ((select public.yonetici_mi()) or k.olusturan_id = (select auth.uid()))
  ));
