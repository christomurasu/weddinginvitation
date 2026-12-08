import { supabase } from "../../../lib/supabase"
import WishForm from "../Wishform"
import DateMapsRow from "../DateMapsRow"
import MusicPlayer from "../MusicPlayer"
import { t, Lang } from "../Translations"
import Town from "./Town"

const h = { fontFamily: "'Poppins', sans-serif", fontWeight: 700, color: "#5F5F5F", textAlign: "center" as const }
const p = { fontFamily: "'Poppins', sans-serif", fontSize: 13, color: "#5F5F5F", textAlign: "center" as const, lineHeight: 1.6 }

export default async function TownPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const { data: guest } = await supabase.from("guests").select("*, weddings(*)").eq("code", code).single()
  if (!guest) return <p style={{ ...p, marginTop: 80 }}>Invitation not found</p>

  const wedding = guest.weddings
  const lang: Lang = guest.language === "id" ? "id" : "en"
  const tr = t[lang]
  const isCeremonyOnly = guest.invitation_type === "ceremony"
  const photos = (await supabase.from("wedding_photos").select("url").eq("wedding_id", wedding.id).order("order_index")).data ?? []
  const wishes = (await supabase.from("wishes").select("*").eq("wedding_id", wedding.id).order("created_at", { ascending: false })).data ?? []

  const iso = wedding.wedding_date_iso ? new Date(wedding.wedding_date_iso) : null
  const locale = lang === "id" ? "id-ID" : "en-US"
  const dayName = iso?.toLocaleDateString(locale, { weekday: "long" }) ?? ""
  const day = iso?.getDate() ?? ""
  const monthYear = iso?.toLocaleDateString(locale, { month: "long", year: "numeric" }) ?? ""

  const venue = (title: string, img: string | null, name: string, address: string, time: string, mapsUrl: string) => (
    <div style={{ marginBottom: 32 }}>
      <p style={{ ...h, fontSize: 16, marginBottom: 12 }}>{title}</p>
      {img && <img src={img} alt={title} style={{ width: "100%", objectFit: "contain", marginBottom: 12 }} />}
      <p style={{ ...h, fontSize: 14 }}>{name}</p>
      <p style={{ ...p, marginBottom: 12 }}>{address}</p>
      <DateMapsRow dayName={dayName} day={day} monthYear={monthYear} time={time} mapsUrl={mapsUrl} lang={lang} />
    </div>
  )

  const gallery = [wedding.gallery1_url, wedding.gallery2_url, wedding.gallery3_url, ...photos.map((x: { url: string }) => x.url)].filter(Boolean)

  return (
    <>
      {wedding.music_url && <MusicPlayer musicUrl={wedding.music_url} />}
      <Town
        weddingId={wedding.id}
        code={code}
        guestName={guest.greeting || guest.name}
        partner1={wedding.partner1}
        partner2={wedding.partner2}
        date={wedding.date}
        lang={lang}
        panels={{
          couple: (
            <div>
              {wedding.couple_photo_url && <img src={wedding.couple_photo_url} alt="" style={{ width: "100%", marginBottom: 16 }} />}
              <p style={{ ...h, fontSize: 20 }}>{wedding.partner1}</p>
              <p style={{ ...p, marginBottom: 16 }}>{tr.firstSonOf}<br />{wedding.groom_father} & {wedding.groom_mother}</p>
              <p style={{ ...h, fontSize: 20 }}>{wedding.partner2}</p>
              <p style={{ ...p, marginBottom: 16 }}>{tr.firstDaughterOf}<br />{wedding.bride_father} & {wedding.bride_mother}</p>
              {wedding.verse && <p style={{ ...p, fontStyle: "italic" }}>{wedding.verse}<br />{wedding.verse_source}</p>}
            </div>
          ),
          event: (
            <div>
              {venue(tr.holyMatrimony, wedding.ceremony_image_url, wedding.ceremony_venue, wedding.ceremony_address, wedding.ceremony_time, wedding.ceremony_maps_url)}
              {!isCeremonyOnly && venue(tr.reception, wedding.reception_image_url, wedding.reception_venue, wedding.reception_address, wedding.reception_time, wedding.reception_maps_url)}
            </div>
          ),
          gallery: (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {gallery.map((url: string) => <img key={url} src={url} alt="" style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover" }} />)}
            </div>
          ),
          rsvp: (
            <div>
              <WishForm
                weddingId={wedding.id}
                guestName={guest.name}
                lang={lang}
                guestCode={code}
                guestGreeting={guest.greeting || "Honoured Guest"}
                isCeremonyOnly={isCeremonyOnly}
                maxAttendees={guest.max_attendees ?? 1}
                ceremonyRsvp={guest.ceremony_rsvp ?? "pending"}
                ceremonyAdults={guest.ceremony_adults ?? 0}
                ceremonyKids={guest.ceremony_kids ?? 0}
                receptionRsvp={guest.reception_rsvp ?? "pending"}
                receptionAdults={guest.reception_adults ?? 0}
                receptionKids={guest.reception_kids ?? 0}
              />
              <p style={{ ...h, fontSize: 15, margin: "28px 0 12px" }}>{tr.wishesTitle}</p>
              {wishes.map((w: { id: string; guest_name: string; message: string }) => (
                <div key={w.id} style={{ background: "#E3E0D9", padding: "10px 12px", marginBottom: 8 }}>
                  <p style={{ ...p, textAlign: "left", fontWeight: 700 }}>{w.guest_name}</p>
                  <p style={{ ...p, textAlign: "left" }}>{w.message}</p>
                </div>
              ))}
            </div>
          ),
        }}
      />
    </>
  )
}
