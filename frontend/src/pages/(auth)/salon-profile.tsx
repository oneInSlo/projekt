import * as React from "react"
import { cn } from "cn"
import { Link, useParams } from "react-router"
import { AppSidebar } from "../../components/app-sidebar"
import { ProfileSection } from "../../components/profile-section"
import { ServiceList } from "../../components/service-list"
import { buttonVariants } from "../../components/ui/button"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "../../components/ui/sidebar"
import { useAuth } from "../../context/AuthContext"
import { getSalonProfile, type SalonProfile as SalonProfileData } from "../../lib/api"
import { resolveImageUrl } from "../../lib/images"
import { formatSalonAddress, isNotFoundError } from "../../lib/salon-profile"

type ProfileResult =
  | { id: string; status: "ready"; salon: SalonProfileData }
  | { id: string; status: "error"; notFound: boolean }

const MISSING = "ni podatka"

function SalonCoverImage({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = React.useState(false)
  const src = resolveImageUrl(url)

  if (!src || failed) {
    return (
      <div className="flex h-64 w-full items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground">
        Salon nima slike
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={name}
      className="h-64 w-full rounded-lg object-cover"
      onError={() => setFailed(true)}
    />
  )
}

function ContactRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex gap-2 text-sm">
      <dt className="w-24 shrink-0 font-medium">{label}</dt>
      <dd className={value ? "" : "text-muted-foreground"}>{value || MISSING}</dd>
    </div>
  )
}

function BackToSearch() {
  return (
    <Link to="/dashboard" className={cn(buttonVariants({ variant: "outline" }))}>
      Nazaj na iskanje
    </Link>
  )
}

export default function SalonProfile() {
  const { id = "" } = useParams()
  const { accessToken } = useAuth()
  const [result, setResult] = React.useState<ProfileResult | null>(null)

  React.useEffect(() => {
    if (!accessToken) return
    let cancelled = false

    getSalonProfile(id, accessToken)
      .then(({ salon }) => {
        if (!cancelled) setResult({ id, status: "ready", salon })
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ id, status: "error", notFound: isNotFoundError(error) })
      })

    return () => {
      cancelled = true
    }
  }, [id, accessToken])

  const current = result?.id === id ? result : null

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <h1 className="text-lg font-semibold">NailBabe</h1>
        </header>

        <div className="space-y-6 p-6">
          {!current && <p className="text-sm text-muted-foreground">Nalagam profil salona…</p>}

          {current?.status === "error" && (
            <div className="flex flex-col items-start gap-4">
              <p role="alert" className="text-base">
                {current.notFound
                  ? "Salon ne obstaja"
                  : "Profila salona ni bilo mogoče naložiti. Poskusite znova."}
              </p>
              <BackToSearch />
            </div>
          )}

          {current?.status === "ready" && <SalonProfileContent salon={current.salon} />}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

function SalonProfileContent({ salon }: { salon: SalonProfileData }) {
  const subtitle = [salon.category_name, salon.region_name].filter(Boolean).join(" • ")

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{salon.name}</h2>
          {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
        </div>
        <BackToSearch />
      </div>

      <SalonCoverImage key={salon.id} url={salon.image_url} name={salon.name} />

      <div className="grid gap-6 md:grid-cols-2">
        <ProfileSection title="O salonu" emptyText="Salon še nima opisa." isEmpty={!salon.description?.trim()}>
          <p className="whitespace-pre-line text-sm">{salon.description}</p>
        </ProfileSection>

        <ProfileSection title="Kontakt" emptyText={MISSING} isEmpty={false}>
          <dl className="space-y-2">
            <ContactRow label="Naslov" value={formatSalonAddress(salon)} />
            <ContactRow label="Telefon" value={salon.phone} />
            <ContactRow label="E-pošta" value={salon.email} />
            <ContactRow label="Instagram" value={salon.instagram} />
          </dl>
        </ProfileSection>

        <ProfileSection
          title="Storitve in cenik"
          emptyText="Salon še nima objavljenih storitev"
          isEmpty={!salon.services?.length}
        >
          <ServiceList services={salon.services ?? []} />
        </ProfileSection>

        <ProfileSection title="Delovni čas" emptyText="Delovni čas ni objavljen" isEmpty />

        <ProfileSection
          title="Nail artisti"
          emptyText="Salon še nima nail artistov."
          isEmpty={salon.artists.length === 0}
          className="md:col-span-2"
        >
          <ul className="grid gap-4 sm:grid-cols-2">
            {salon.artists.map((artist) => (
              <li key={artist.id} className="rounded-lg border p-4">
                <p className="font-semibold">{artist.display_name || "Nail artist"}</p>
                <p className={artist.specialty ? "text-sm" : "text-sm text-muted-foreground"}>
                  {artist.specialty || "Specializacija ni navedena"}
                </p>
                {artist.bio && <p className="mt-2 text-sm text-muted-foreground">{artist.bio}</p>}
              </li>
            ))}
          </ul>
        </ProfileSection>

        <ProfileSection title="Galerija del" emptyText="Galerija je prazna" isEmpty className="md:col-span-2" />
      </div>
    </>
  )
}
