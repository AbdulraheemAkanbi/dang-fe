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
import { useDrop, useSaveDrop } from "../hooks/use-lifestyle";
import { dropFormSchema, EARLY_ACCESS_HOURS, type DropFormValues } from "../schemas/drop-form.schema";
import type { Drop, DropInput } from "../types";
import { ProductThumb } from "./shared";

const TIME_ZONE = "Africa/Lagos";
const HOURS_OPTIONS = EARLY_ACCESS_HOURS.map((h) => ({ value: String(h), label: `${h} hours` }));
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

const EMPTY: DropFormValues = {
  title: "",
  description: "",
  price: "",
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
    price: d.price === null ? "" : String(d.price),
    publishDate: toYmd(d.publishedAt),
    publishTime: lagosTime(d.publishedAt),
    shopUrl: d.shopUrl,
    earlyAccessHours: String(d.earlyAccessHours) as DropFormValues["earlyAccessHours"],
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
  const save = useSaveDrop(drop?.id);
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

  const persist = (v: DropFormValues, status: DropInput["status"]) => {
    setServerError(null);
    const publishedAt =
      v.publishDate && v.publishTime
        ? zonedTimeToIso(v.publishDate, v.publishTime, TIME_ZONE)
        : tomorrowIso();
    save.mutate(
      {
        title: v.title.trim(),
        description: v.description.trim(),
        ...(imagePreview ? { imageUrl: imagePreview } : {}),
        price: v.price === "" ? null : Number(v.price),
        publishedAt,
        earlyAccessHours: Number(v.earlyAccessHours),
        shopUrl: v.shopUrl.trim(),
        status,
      },
      {
        onSuccess: () => {
          push({ tone: "success", title: status === "draft" ? "Draft saved" : drop ? "Drop updated" : "Drop published" });
          router.push("/commerce/lifestyle");
        },
        onError: (e) => setServerError(e.message || "Something went wrong. Please try again."),
      }
    );
  };

  const publish = handleSubmit((v) => persist(v, "active"));

  /** Drafts only need a title; the rest can be completed later. */
  const saveDraft = async () => {
    if (await trigger("title")) persist(getValues(), "draft");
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
                // The mock store keeps this blob URL for the session, so it is not revoked.
                setImagePreview(f ? URL.createObjectURL(f) : undefined);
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

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Displayed price (where relevant)" error={errors.price?.message}>
              {(c) => <Input inputMode="decimal" placeholder="₦0.00" {...c} {...register("price")} />}
            </FormField>
            <FormField label="Publish date" required error={errors.publishDate?.message}>
              {(c) => <Input type="date" {...c} {...register("publishDate")} />}
            </FormField>
            <FormField label="Publish time" required error={errors.publishTime?.message}>
              {(c) => <Input type="time" {...c} {...register("publishTime")} />}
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
                render={({ field }) => <Select {...c} options={HOURS_OPTIONS} {...field} />}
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
            Early access · ends in {hours} hours
          </Badge>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3 lg:pr-[300px]">
        <LinkButton href="/commerce/lifestyle" variant="outline" className="min-w-[92px]">
          Cancel
        </LinkButton>
        <Button variant="outline" className="ml-auto" onClick={saveDraft} disabled={save.isPending}>
          Save Draft
        </Button>
        <Button type="submit" loading={save.isPending}>
          {drop ? "Save & Publish" : "Publish"}
        </Button>
      </div>
    </form>
  );
}
