import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/auth-context";
import { api, ApiError } from "@/lib/api";
import { formatGbpFromPence, pricingUnitLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Category = { id: string; name: string; slug: string };
type ManagerProperty = {
  id: string;
  title: string;
  status: string;
  neighbourhood: string;
  city: string;
  pricingUnit: string;
  pricePence: number;
  images: Array<{ id: string; url: string; alt: string }>;
};

const PHOTO_OPTIONS = [
  {
    url: "/images/properties/clerkenwell-living.jpg",
    alt: "Sunlit living room with tall windows",
  },
  {
    url: "/images/properties/balham-house.jpg",
    alt: "Victorian terrace exterior",
  },
  {
    url: "/images/properties/camden-loft.jpg",
    alt: "Warehouse loft with industrial finishes",
  },
  {
    url: "/images/properties/richmond-garden.jpg",
    alt: "Garden terrace overlooking greenery",
  },
  {
    url: "/images/properties/kensington-living.jpg",
    alt: "Boutique living room with soft neutrals",
  },
  {
    url: "/images/properties/hackney-canal.jpg",
    alt: "Canal-side flat interior",
  },
] as const;

const formSchema = z.object({
  title: z.string().min(3, "Enter a title"),
  description: z.string().min(20, "Describe the home in at least 20 characters"),
  addressLine1: z.string().min(3, "Enter the street address"),
  city: z.string().min(2),
  postcode: z.string().min(2),
  neighbourhood: z.string().min(2),
  pricingUnit: z.enum(["MONTHLY", "DAILY", "NIGHTLY", "EVENT"]),
  pricePounds: z.coerce.number().min(1, "Price must be at least £1"),
  bedrooms: z.coerce.number().int().min(0).max(30),
  bathrooms: z.coerce.number().int().min(0).max(30),
  categorySlug: z.string().min(1, "Choose a category"),
  amenities: z.string().optional(),
  photoUrl: z.string().min(1, "Choose a photo"),
  submitForApproval: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

export function ManagerPropertiesPage() {
  const { logout, user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<{ items: Category[] }>("/api/categories"),
  });
  const propertiesQuery = useQuery({
    queryKey: ["manager-properties"],
    queryFn: () => api<{ items: ManagerProperty[] }>("/api/manager/properties"),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      addressLine1: "",
      city: "London",
      postcode: "",
      neighbourhood: "",
      pricingUnit: "MONTHLY",
      pricePounds: 1500,
      bedrooms: 1,
      bathrooms: 1,
      categorySlug: "",
      amenities: "Fibre broadband, Washer dryer",
      photoUrl: PHOTO_OPTIONS[0].url,
      submitForApproval: true,
    },
  });

  const selectedPhoto = watch("photoUrl");
  const photoAlt = useMemo(
    () => PHOTO_OPTIONS.find((photo) => photo.url === selectedPhoto)?.alt ?? "Property photo",
    [selectedPhoto],
  );

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      api<{ property: ManagerProperty }>("/api/manager/properties", {
        method: "POST",
        body: JSON.stringify({
          title: values.title.trim(),
          description: values.description.trim(),
          addressLine1: values.addressLine1.trim(),
          city: values.city.trim(),
          postcode: values.postcode.trim(),
          neighbourhood: values.neighbourhood.trim(),
          pricingUnit: values.pricingUnit,
          pricePence: Math.round(values.pricePounds * 100),
          bedrooms: values.bedrooms,
          bathrooms: values.bathrooms,
          categorySlug: values.categorySlug,
          amenities: (values.amenities ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          images: [{ url: values.photoUrl, alt: photoAlt, sortOrder: 0 }],
          submitForApproval: values.submitForApproval,
        }),
      }),
    onSuccess: async (result) => {
      setError(null);
      setNotice(
        result.property.status === "PENDING_APPROVAL"
          ? "Listing created and submitted for admin approval."
          : "Draft listing saved. Submit it when the photos and copy are ready.",
      );
      reset({
        title: "",
        description: "",
        addressLine1: "",
        city: "London",
        postcode: "",
        neighbourhood: "",
        pricingUnit: "MONTHLY",
        pricePounds: 1500,
        bedrooms: 1,
        bathrooms: 1,
        categorySlug: categoriesQuery.data?.items[0]?.slug ?? "",
        amenities: "Fibre broadband, Washer dryer",
        photoUrl: PHOTO_OPTIONS[0].url,
        submitForApproval: true,
      });
      await queryClient.invalidateQueries({ queryKey: ["manager-properties"] });
      await queryClient.invalidateQueries({ queryKey: ["me-dashboard"] });
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiError ? err.message : "Could not create listing");
    },
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => api(`/api/manager/properties/${id}/submit`, { method: "POST", body: "{}" }),
    onSuccess: async () => {
      setError(null);
      setNotice("Listing submitted for admin approval.");
      await queryClient.invalidateQueries({ queryKey: ["manager-properties"] });
      await queryClient.invalidateQueries({ queryKey: ["me-dashboard"] });
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiError ? err.message : "Could not submit listing");
    },
  });

  const categories = categoriesQuery.data?.items ?? [];
  const properties = propertiesQuery.data?.items ?? [];

  return (
    <main className="min-h-screen bg-[#efe8dc]">
      <header className="border-b border-[#d7cbb8] bg-[#e7dccb]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/60">Manager listings · {user?.name}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/app/manager">
              <Button size="sm" variant="outline">
                Workspace
              </Button>
            </Link>
            <Link to="/app/manager/bookings">
              <Button size="sm" variant="outline">
                Bookings
              </Button>
            </Link>
            <Button type="button" size="sm" variant="outline" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-[1.5rem] border border-[#d7cbb8] bg-[#f7f1e8] p-6">
          <h1 className="font-serif text-3xl text-ink">Create a listing</h1>
          <p className="mt-2 text-sm text-ink/65">
            Add a home with at least one photo, then submit it for admin approval. Photos use the
            local Letwell image library (no Cloudinary required for the demo).
          </p>

          {error ? (
            <p className="mt-4 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="mt-4 text-sm text-teal-900" role="status">
              {notice}
            </p>
          ) : null}

          <form
            className="mt-6 space-y-4"
            onSubmit={handleSubmit((values) => createMutation.mutate(values))}
          >
            <div>
              <Label htmlFor="title">Title</Label>
              <Input id="title" className="mt-1" {...register("title")} />
              {errors.title ? <p className="mt-1 text-xs text-red-700">{errors.title.message}</p> : null}
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <textarea
                id="description"
                rows={4}
                className="mt-1 w-full rounded-md border border-ink/15 bg-white px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                {...register("description")}
              />
              {errors.description ? (
                <p className="mt-1 text-xs text-red-700">{errors.description.message}</p>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="addressLine1">Address</Label>
                <Input id="addressLine1" className="mt-1" {...register("addressLine1")} />
              </div>
              <div>
                <Label htmlFor="neighbourhood">Neighbourhood</Label>
                <Input id="neighbourhood" className="mt-1" {...register("neighbourhood")} />
              </div>
              <div>
                <Label htmlFor="city">City</Label>
                <Input id="city" className="mt-1" {...register("city")} />
              </div>
              <div>
                <Label htmlFor="postcode">Postcode</Label>
                <Input id="postcode" className="mt-1" {...register("postcode")} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pricingUnit">Pricing unit</Label>
                <select
                  id="pricingUnit"
                  className="mt-1 h-11 w-full rounded-md border border-ink/15 bg-white px-3 text-sm"
                  {...register("pricingUnit")}
                >
                  <option value="MONTHLY">Monthly (pcm)</option>
                  <option value="DAILY">Daily</option>
                  <option value="NIGHTLY">Nightly</option>
                  <option value="EVENT">Event</option>
                </select>
              </div>
              <div>
                <Label htmlFor="pricePounds">Price (GBP)</Label>
                <Input id="pricePounds" type="number" step="1" min="1" className="mt-1" {...register("pricePounds")} />
              </div>
              <div>
                <Label htmlFor="bedrooms">Bedrooms</Label>
                <Input id="bedrooms" type="number" min="0" className="mt-1" {...register("bedrooms")} />
              </div>
              <div>
                <Label htmlFor="bathrooms">Bathrooms</Label>
                <Input id="bathrooms" type="number" min="0" className="mt-1" {...register("bathrooms")} />
              </div>
            </div>
            <div>
              <Label htmlFor="categorySlug">Category</Label>
              <select
                id="categorySlug"
                className="mt-1 h-11 w-full rounded-md border border-ink/15 bg-white px-3 text-sm"
                {...register("categorySlug")}
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
              {errors.categorySlug ? (
                <p className="mt-1 text-xs text-red-700">{errors.categorySlug.message}</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="amenities">Amenities (comma separated)</Label>
              <Input id="amenities" className="mt-1" {...register("amenities")} />
            </div>
            <fieldset>
              <legend className="text-sm font-medium text-ink">Photo</legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {PHOTO_OPTIONS.map((photo) => (
                  <label
                    key={photo.url}
                    className={`cursor-pointer overflow-hidden rounded-xl border ${
                      selectedPhoto === photo.url ? "border-teal-800 ring-2 ring-teal-800/40" : "border-ink/10"
                    }`}
                  >
                    <input
                      type="radio"
                      value={photo.url}
                      className="sr-only"
                      {...register("photoUrl")}
                    />
                    <img src={photo.url} alt={photo.alt} className="aspect-[4/3] w-full object-cover" />
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" {...register("submitForApproval")} />
              Submit for admin approval immediately
            </label>
            <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Save listing"}
            </Button>
          </form>
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-2xl text-ink">Your listings</h2>
          {propertiesQuery.isLoading ? <p className="text-sm text-ink/60">Loading...</p> : null}
          {!propertiesQuery.isLoading && properties.length === 0 ? (
            <p className="text-sm text-ink/60">No listings yet.</p>
          ) : null}
          <ul className="space-y-3">
            {properties.map((property) => (
              <li key={property.id} className="rounded-[1.25rem] border border-[#d7cbb8] bg-[#f7f1e8] p-4">
                <div className="flex gap-3">
                  <img
                    src={property.images[0]?.url ?? "/images/properties/clerkenwell-living.jpg"}
                    alt={property.images[0]?.alt ?? property.title}
                    className="h-20 w-24 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs uppercase tracking-wide text-ink/45">{property.status}</p>
                    <p className="truncate font-medium text-ink">{property.title}</p>
                    <p className="text-sm text-ink/60">
                      {property.neighbourhood}, {property.city} · {formatGbpFromPence(property.pricePence)}{" "}
                      {pricingUnitLabel(property.pricingUnit)}
                    </p>
                    {property.status === "DRAFT" || property.status === "REJECTED" ? (
                      <Button
                        type="button"
                        size="sm"
                        className="mt-3"
                        disabled={submitMutation.isPending}
                        onClick={() => submitMutation.mutate(property.id)}
                      >
                        Submit for approval
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
