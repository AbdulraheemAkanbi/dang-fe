"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { SPACE_CATEGORY_OPTIONS } from "../../data/options";
import { useCreateSpace } from "../../hooks/use-community";
import {
  createSpaceSchema,
  parseRules,
  validateCover,
  type CreateSpaceValues,
} from "../../../../app/(dashboard)/community/live/schemas/create-space-schema";

interface SpaceFormDrawerProps {
  open: boolean;
  onClose: () => void;
}

const field =
  "w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const label = "mb-1.5 block text-sm font-medium text-ink";
const hint = "mt-1 text-xs text-ink-muted";

const DEFAULTS: CreateSpaceValues = {
  name: "",
  categoryId: "",
  description: "",
  rules: "",
};

export function SpaceFormDrawer(props: SpaceFormDrawerProps) {
  // Remount per open so the form + cover preview reset after every submit/cancel.
  return props.open ? <Body {...props} /> : null;
}

function Body({ open, onClose }: SpaceFormDrawerProps) {
  const create = useCreateSpace();
  const fileRef = useRef<HTMLInputElement>(null);
  const [cover, setCover] = useState<{ file: File; url: string } | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateSpaceValues>({
    resolver: zodResolver(createSpaceSchema),
    defaultValues: DEFAULTS,
  });

  // Release the object URL when it's replaced or the drawer unmounts.
  useEffect(
    () => () => {
      if (cover) URL.revokeObjectURL(cover.url);
    },
    [cover]
  );

  const pick = (file: File | undefined): void => {
    if (!file) return;
    const problem = validateCover(file);
    setCoverError(problem);
    if (!problem) setCover({ file, url: URL.createObjectURL(file) });
  };

  const submit = handleSubmit((v) => {
    setServerError(null);
    create.mutate(
      {
        name: v.name,
        description: v.description,
        categoryId: v.categoryId,
        guidelines: parseRules(v.rules),
        coverUrl: cover?.url,
        coverFileName: cover?.file.name,
      },
      {
        onSuccess: onClose,
        onError: (e) =>
          setServerError(
            e.message || "Could not create the space. Please try again."
          ),
      }
    );
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label="Create space"
      placement="right"
      dismissible={!create.isPending}
    >
      <form
        onSubmit={submit}
        noValidate
        className="flex h-full min-h-0 flex-col"
      >
        <DialogHeader title="Create Space" onClose={onClose} />

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div>
            <span className={label}>Space Cover Image</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              hidden
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {cover ? (
              <div className="relative h-32 w-56 overflow-hidden rounded-lg border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cover.url}
                  alt="Cover preview"
                  className="size-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove cover image"
                  onClick={() => setCover(null)}
                  className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pick(e.dataTransfer.files[0]);
                }}
                className="flex h-32 w-56 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-white px-3 text-center hover:border-brand-400"
              >
                <ImagePlus className="size-6 text-brand-600" aria-hidden />
                <span className="text-xs font-medium text-ink">
                  Upload cover image
                </span>
                <span className="text-[10px] text-ink-muted">
                  PNG, JPG · Recommended 1280×720
                </span>
                <span className="mt-1 rounded border border-brand-500 px-2 py-0.5 text-[10px] font-medium text-brand-600">
                  Browse Files
                </span>
              </button>
            )}
            {coverError && (
              <p role="alert" className="mt-1 text-xs text-danger">
                {coverError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="space-name" className={label}>
              Space name
            </label>
            <input
              id="space-name"
              placeholder="e.g. Wealth Building"
              aria-invalid={Boolean(errors.name)}
              className={cn(field, "h-11", errors.name && "border-danger")}
              {...register("name")}
            />
            {errors.name ? (
              <p role="alert" className="mt-1 text-xs text-danger">
                {errors.name.message}
              </p>
            ) : (
              <p className={hint}>
                Choose a clear and concise name for your space
              </p>
            )}
          </div>

          <div>
            <label htmlFor="space-category" className={label}>
              Category
            </label>
            <div className="relative">
              <select
                id="space-category"
                aria-invalid={Boolean(errors.categoryId)}
                className={cn(
                  field,
                  "h-11 appearance-none pr-9",
                  errors.categoryId && "border-danger"
                )}
                {...register("categoryId")}
              >
                <option value="">Select category</option>
                {SPACE_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
                aria-hidden
              />
            </div>
            {errors.categoryId ? (
              <p role="alert" className="mt-1 text-xs text-danger">
                Select a category
              </p>
            ) : (
              <p className={hint}>This helps members find space easily</p>
            )}
          </div>

          <div>
            <label htmlFor="space-description" className={label}>
              Description
            </label>
            <textarea
              id="space-description"
              rows={3}
              placeholder="A space for DANG creators to share ideas, get support, collaborate and grow together"
              aria-invalid={Boolean(errors.description)}
              className={cn(
                field,
                "resize-none py-2.5",
                errors.description && "border-danger"
              )}
              {...register("description")}
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs text-danger">
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="space-rules" className={label}>
              Community rules
            </label>
            <textarea
              id="space-rules"
              rows={3}
              placeholder="Keep the space positive, respectful and on-topic (one per line)"
              className={cn(field, "resize-none py-2.5")}
              {...register("rules")}
            />
            {errors.rules && (
              <p role="alert" className="mt-1 text-xs text-danger">
                {errors.rules.message}
              </p>
            )}
          </div>

          {serverError && (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {serverError}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-between border-t border-line px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={create.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={create.isPending}>
            Create Space
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
