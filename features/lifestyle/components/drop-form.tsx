"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney, toYmd } from "@/lib/format";
import { zonedTimeToIso } from "@/lib/timezone";
import { useToastStore } from "@/stores/toast-store";
import { errorMessage } from "@/services/core/api-error";
import { useDrop, useDropCategories, useSaveDrop } from "../hooks/use-lifestyle";
import { dropFormSchema, EARLY_ACCESS_HOURS, type DropFormValues } from "../schemas/drop-form.schema";
import type { Drop, DropTier } from "../types";
import { ProductThumb, TIER_LABEL } from "./shared";

const TIME_ZONE = "Africa/Lagos";
const hoursLabel = (h: number) => (h === 168 ? "1 week" : `${h} hours`);
const TIER_OPTIONS = (Object.keys(TIER_LABEL) as DropTier[]).map((t) => ({ value: t, label: TIER_LABEL[t] }));
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

const EMPTY: DropFormValues = {
  title: "",
  description: "",
  category: "",
  contents: "",
  minTier: "BABY",
  price: "",
  compareAtPrice: "",
  publishDate: "",
  publishTime: "",
  shopUrl: "",
  earlyAccessHours: "24",
};

function lagosTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(iso)
  );
}

function toValues(d: Drop): DropFormValues {
  return {
    title: d.title,
    description: d.description,
    category: d.category,
    contents: d.contents.join("\n"),
    minTier: d.minTier,
    price: d.price === null ? "" : String(d.price),
    compareAtPrice: d.compareAtPrice === null ? "" : String(d.compareAtPrice),
    publishDate: toYmd(d.publishedAt),
    publishTime: lagosTime(d.publishedAt),
    shopUrl: d.shopUrl,
    earlyAccessHours: String(d.earlyAccessHours),
  };
}

/** Drafts saved without a schedule default to this time tomorrow. */
function tomorrowIso(): string {
  return new Date(Date.now() + 86_400_000).toISOString();
}

/** Create (`dropId` omitted) or edit an existing drop. */
export function DropForm({ dropId }: { dropId?: string }) {
  const existing = useDrop(dropId ?? null);
  if (dropId && existing.isLoading) return <Skeleton className="h-[560px] rounded-card" />;
  if (dropId && !existing.data)
    return (
      <Card className="p-10 text-center text-sm text-ink-muted">
        This drop couldn&apos;t be found.{" "}
        <Link href="/commerce/lifestyle" className="font-medium text-brand-500 underline">
          Back to DANG Lifestyle
        </Link>
      </Card>
    );
  return <DropFormBody drop={existing.data} />;
}

function DropFormBody({ drop }: { drop: Drop | undefined }) {
  const router = useRouter();
  const push = useToastStore((s) => s.push);
  const save = useSaveDrop(drop);
  const categories = useDropCategories();
  // Once a drop has gone live its publish time can't change; drafts and upcoming drops can be moved.
  const timeLocked = drop?.status === "active" || drop?.status === "expired";
  const hoursOptions = [...new Set<number>([...EARLY_ACCESS_HOURS, ...(drop ? [drop.earlyAccessHours] : [])])]
    .sort((a, b) => a - b)
    .map((h) => ({ value: String(h), label: hoursLabel(h) }));
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | undefined>(drop?.imageUrl);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<DropFormValues>({
    resolver: zodResolver(dropFormSchema),
    defaultValues: drop ? toValues(drop) : EMPTY,
  });

  const [title, price, hours] = useWatch({ control, name: ["title", "price", "earlyAccessHours"] });

  const persist = (v: DropFormValues, publish: boolean) => {
    setServerError(null);
    const publishedAt =
      v.publishDate && v.publishTime
        ? zonedTimeToIso(v.publishDate, v.publishTime, TIME_ZONE)
        : tomorrowIso();
    save.mutate(
      {
        title: v.title.trim(),
        description: v.description.trim(),
        image,
        price: v.price === "" ? null : Number(v.price),
        compareAtPrice: v.compareAtPrice === "" ? null : Number(v.compareAtPrice),
        category: v.category,
        contents: v.contents.split("\n").map((l) => l.trim()).filter(Boolean),
        minTier: v.minTier,
        publishedAt,
        earlyAccessHours: Number(v.earlyAccessHours),
        shopUrl: v.shopUrl.trim(),
        publish,
      },
      {
        onSuccess: () => {
          push({ tone: "success", title: drop && drop.status !== "draft" ? "Drop updated" : publish ? "Drop published" : "Draft saved" });
          router.push("/commerce/lifestyle");
        },
        onError: (e) => setServerError(errorMessage(e)),
      }
    );
  };

  const publish = handleSubmit((v) => persist(v, true));

  /** The API needs a title, shop link and publish time even for a draft. */
  const saveDraft = async () => {
    if (await trigger()) persist(getValues(), false);
  };

  return (
    <form onSubmit={publish} noValidate className="space-y-6">
      <div>
        <Link href="/commerce/lifestyle" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden /> Back to DANG Lifestyle
        </Link>
        <h1 className="mt-4 text-xl font-medium">{drop ? "Edit Drop" : "Create Drop"}</h1>
        <p className="mt-1 text-sm text-ink-muted">Configure the announcement members see in the DANG app</p>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Card className="min-w-0 flex-1 space-y-5 p-5">
          <FormField label="Drop title" required error={errors.title?.message}>
            {(c) => <Input placeholder="Enter drop title" {...c} {...register("title")} />}
          </FormField>

          <div>
            <p className="mb-2 text-[13px] font-medium text-ink">Product or offer image</p>
            <FileDropzone
              value={image}
              onChange={(f) => {
                setImage(f);
                if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
                setImagePreview(f ? URL.createObjectURL(f) : drop?.imageUrl);
              }}
              accept={IMAGE_TYPES}
              title="Upload image"
              hint="Shown on the mobile announcement"
              existingUrl={drop?.imageUrl}
              boxClassName="h-[136px] w-full bg-surface-page"
            />
          </div>

          <FormField label="Description" error={errors.description?.message}>
            {(c) => <Textarea rows={3} placeholder="Explain the product or offer" {...c} {...register("description")} />}
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" error={errors.category?.message} hint="The offer type, e.g. Early access, Freebie, Discount">
              {(c) => <Input list="drop-categories" placeholder="Early access" {...c} {...register("category")} />}
            </FormField>
            <datalist id="drop-categories">
              {(categories.data ?? []).map((cat) => (
                <option key={cat.value} value={cat.value} />
              ))}
            </datalist>
            <FormField label="Who gets early access">
              {(c) => (
                <Controller
                  control={control}
                  name="minTier"
                  render={({ field }) => <Select {...c} options={TIER_OPTIONS} {...field} />}
                />
              )}
            </FormField>
          </div>

          <FormField label="What's inside" error={errors.contents?.message} hint="One item per line (up to 20)">
            {(c) => <Textarea rows={3} placeholder={"Glow serum 30ml\nBody butter 200g"} {...c} {...register("contents")} />}
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Price (where relevant)" error={errors.price?.message}>
              {(c) => <Input inputMode="decimal" placeholder="₦0.00" {...c} {...register("price")} />}
            </FormField>
            <FormField label="Was price (struck through)" error={errors.compareAtPrice?.message}>
              {(c) => <Input inputMode="decimal" placeholder="₦0.00" {...c} {...register("compareAtPrice")} />}
            </FormField>
            <FormField
              label="Publish date"
              required
              error={errors.publishDate?.message}
              hint={timeLocked ? "A drop that has gone live keeps its publish time" : undefined}
            >
              {(c) => <Input type="date" readOnly={timeLocked} {...c} {...register("publishDate")} />}
            </FormField>
            <FormField label="Publish time" required error={errors.publishTime?.message}>
              {(c) => <Input type="time" readOnly={timeLocked} {...c} {...register("publishTime")} />}
            </FormField>
          </div>

          <FormField
            label="External shop URL"
            required
            error={errors.shopUrl?.message}
            hint="Link to the relevant page on the DANG Lifestyle website. Must be a valid https link."
          >
            {(c) => <Input type="url" placeholder="https://shop.danglifestyle.com/..." {...c} {...register("shopUrl")} />}
          </FormField>

          <FormField label="Early-access duration (early access only)">
            {(c) => (
              <Controller
                control={control}
                name="earlyAccessHours"
                render={({ field }) => <Select {...c} options={hoursOptions} {...field} />}
              />
            )}
          </FormField>

          {serverError && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {serverError}
            </p>
          )}
        </Card>

        <Card className="w-full p-4 lg:sticky lg:top-20 lg:w-[284px]">
          <p className="text-sm font-medium">Member announcement preview</p>
          <div className="mt-3 aspect-[253/127] overflow-hidden rounded-lg">
            <ProductThumb title={title || "serum"} imageUrl={imagePreview} className="size-full rounded-lg" />
          </div>
          <p className="mt-4 truncate text-base font-semibold">{title || "Drop title"}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {price && !errors.price && !Number.isNaN(Number(price)) ? formatMoney(Number(price), "NGN") : "₦0.00"}
          </p>
          <Badge tone="success" className="mt-3">
            Early access · ends in {hoursLabel(Number(hours))}
          </Badge>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3 lg:pr-[300px]">
        <LinkButton href="/commerce/lifestyle" variant="outline" className="min-w-[92px]">
          Cancel
        </LinkButton>
        {drop && drop.status !== "draft" ? (
          <span className="ml-auto" />
        ) : (
          <Button variant="outline" className="ml-auto" onClick={saveDraft} disabled={save.isPending}>
            Save Draft
          </Button>
        )}
        <Button type="submit" loading={save.isPending}>
          {drop && drop.status !== "draft" ? "Save changes" : "Publish"}
        </Button>
      </div>
    </form>
  );
}
