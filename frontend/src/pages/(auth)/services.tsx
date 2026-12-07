import * as React from "react"
import { cn } from "cn"
import { Link, useNavigate } from "react-router"
import { ChevronDown } from "lucide-react"
import { AppSidebar } from "../../components/app-sidebar"
import { ServiceList } from "../../components/service-list"
import { Button, buttonVariants } from "../../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Field, FieldError, FieldGroup, FieldLabel } from "../../components/ui/field"
import { Input } from "../../components/ui/input"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "../../components/ui/sidebar"
import { useAuth } from "../../context/AuthContext"
import {
  createService,
  getMySalon,
  getMySalonServices,
  getSalonCategories,
  type SalonCategory,
  type SalonService,
} from "../../lib/api"
import {
  MAX_SERVICE_DURATION,
  MAX_SERVICE_NAME_LENGTH,
  validateServiceForm,
  type ServiceFormErrors,
  type ServiceFormValues,
} from "../../lib/services"

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "no-salon" }
  | { status: "ready"; categories: SalonCategory[]; services: SalonService[] }

const EMPTY_FORM: ServiceFormValues = { name: "", duration: "", price: "", categoryId: "" }

export default function Services() {
  const { user, accessToken } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = React.useState<LoadState>({ status: "loading" })
  const isManager = user?.role === "salon_manager"

  React.useEffect(() => {
    if (!accessToken || !isManager) {
      navigate("/dashboard", { replace: true })
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const { salon } = await getMySalon(accessToken)
        if (cancelled) return
        if (!salon) {
          setState({ status: "no-salon" })
          return
        }

        const [categoryData, serviceData] = await Promise.all([
          getSalonCategories(),
          getMySalonServices(accessToken),
        ])
        if (!cancelled) {
          setState({ status: "ready", categories: categoryData.categories, services: serviceData.services })
        }
      } catch {
        if (!cancelled) setState({ status: "error" })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [accessToken, isManager, navigate])

  function addService(service: SalonService) {
    setState((current) =>
      current.status === "ready" ? { ...current, services: [...current.services, service] } : current
    )
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <h1 className="text-lg font-semibold">NailBabe</h1>
        </header>

        <div className="space-y-6 p-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">Storitve</h2>
            <p className="text-sm text-muted-foreground">
              Objavite storitve salona. Prikazane bodo v razdelku Storitve in cenik na profilu salona.
            </p>
          </div>

          {state.status === "loading" && <p className="text-sm text-muted-foreground">Nalagam storitve…</p>}

          {state.status === "error" && (
            <p role="alert" className="text-base">
              Storitev ni bilo mogoče naložiti. Poskusite znova.
            </p>
          )}

          {state.status === "no-salon" && (
            <div className="flex flex-col items-start gap-4">
              <p className="text-base">Najprej ustvarite salon.</p>
              <Link to="/dashboard/create-salon" className={cn(buttonVariants({ variant: "outline" }))}>
                Ustvari salon
              </Link>
            </div>
          )}

          {state.status === "ready" && accessToken && (
            <div className="grid gap-6 lg:grid-cols-2">
              <ServiceForm categories={state.categories} accessToken={accessToken} onCreated={addService} />

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Storitve salona</CardTitle>
                </CardHeader>
                <CardContent>
                  {state.services.length ? (
                    <ServiceList services={state.services} />
                  ) : (
                    <p className="text-sm text-muted-foreground">Salon še nima objavljenih storitev</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

interface ServiceFormProps {
  categories: SalonCategory[]
  accessToken: string
  onCreated: (service: SalonService) => void
}

function ServiceForm({ categories, accessToken, onCreated }: ServiceFormProps) {
  const [values, setValues] = React.useState<ServiceFormValues>(EMPTY_FORM)
  const [errors, setErrors] = React.useState<ServiceFormErrors>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [success, setSuccess] = React.useState<string | null>(null)
  const [isPending, setIsPending] = React.useState(false)

  function updateField(field: keyof ServiceFormValues) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { value } = event.target
      setValues((current) => ({ ...current, [field]: value }))
    }
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)
    setSuccess(null)

    const result = validateServiceForm(values)
    setErrors(result.errors)
    if (!result.payload) return

    try {
      setIsPending(true)
      const { service } = await createService(result.payload, accessToken)
      onCreated(service)
      setValues(EMPTY_FORM)
      setSuccess(`Storitev »${service.name}« je objavljena.`)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Storitve ni bilo mogoče shraniti.")
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Nova storitev</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate>
          <FieldGroup className="gap-5">
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel htmlFor="service-name">Naziv</FieldLabel>
              <Input
                id="service-name"
                name="name"
                value={values.name}
                onChange={updateField("name")}
                maxLength={MAX_SERVICE_NAME_LENGTH}
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name && <FieldError>{errors.name}</FieldError>}
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={Boolean(errors.duration)}>
                <FieldLabel htmlFor="service-duration">Trajanje (min)</FieldLabel>
                <Input
                  id="service-duration"
                  name="duration"
                  type="number"
                  min={1}
                  max={MAX_SERVICE_DURATION}
                  step={1}
                  value={values.duration}
                  onChange={updateField("duration")}
                  aria-invalid={Boolean(errors.duration)}
                />
                {errors.duration && <FieldError>{errors.duration}</FieldError>}
              </Field>

              <Field data-invalid={Boolean(errors.price)}>
                <FieldLabel htmlFor="service-price">Cena (€)</FieldLabel>
                <Input
                  id="service-price"
                  name="price"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={values.price}
                  onChange={updateField("price")}
                  aria-invalid={Boolean(errors.price)}
                />
                {errors.price && <FieldError>{errors.price}</FieldError>}
              </Field>
            </div>

            <Field data-invalid={Boolean(errors.categoryId)}>
              <FieldLabel htmlFor="service-category">Kategorija</FieldLabel>
              <div className="relative">
                <select
                  id="service-category"
                  name="categoryId"
                  value={values.categoryId}
                  onChange={updateField("categoryId")}
                  aria-invalid={Boolean(errors.categoryId)}
                  className="h-10 w-full appearance-none rounded-lg border border-input bg-background pl-3 pr-9 text-sm aria-invalid:border-destructive"
                >
                  <option value="" disabled>
                    Izberite kategorijo
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
              </div>
              {errors.categoryId && <FieldError>{errors.categoryId}</FieldError>}
            </Field>

            {submitError && (
              <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {submitError}
              </p>
            )}
            {success && (
              <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                {success}
              </p>
            )}

            <Button type="submit" disabled={isPending} className="w-full bg-[#EBAFE2]">
              {isPending ? "Shranjujem…" : "Dodaj storitev"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
