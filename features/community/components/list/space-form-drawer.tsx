"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/toast-store";
import { SPACE_COVER } from "../../data/mock";
import { SPACE_CATEGORY_OPTIONS } from "../../data/options";
import { useCreateSpace, useUpdateSpace } from "../../hooks/use-community";
import type { Space } from "../../type";
import { CoverPicker, type CoverValue } from "../cover-picker";
import {
  createSpaceSchema,
  parseRules,
  type CreateSpaceValues,
} from "../../../../app/(dashboard)/community/live/schemas/create-space-schema";

interface SpaceFormDrawerProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (space: Space) => void;
  /** Edit mode: the drawer opens filled in with this space and saves changes to it. */
  space?: Space;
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

function Body({ open, onClose, onCreated, space }: SpaceFormDrawerProps) {
  const create = useCreateSpace();
  const update = useUpdateSpace(space?.id ?? "");
  const toast = useToastStore((s) => s.push);
  const editing = Boolean(space);
  const saving = create.isPending || update.isPending;
  const [cover, setCover] = useState<CoverValue | null>(
    space && space.coverUrl !== SPACE_COVER ? { url: space.coverUrl, fileName: space.coverFileName } : null
  );
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<CreateSpaceValues>({
    resolver: zodResolver(createSpaceSchema),
    defaultValues: space
      ? { name: space.name, categoryId: space.category.id, description: space.description, rules: space.guidelines.join("\n") }
      : DEFAULTS,
  });
  const live = useWatch({ control });
  const coverChanged = editing && (cover?.url ?? SPACE_COVER) !== space?.coverUrl;

  const submit = handleSubmit((v) => {
    setServerError(null);
    const payload = {
      name: v.name,
      description: v.description,
      categoryId: v.categoryId,
      guidelines: parseRules(v.rules),
      coverUrl: cover?.url ?? SPACE_COVER,
      coverFileName: cover?.fileName ?? "default-cover.jpg",
    };
    const fail = (e: Error) => setServerError(e.message || `Could not ${editing ? "save" : "create"} the space. Please try again.`);
    if (space)
      update.mutate(payload, {
        onSuccess: () => {
          toast({ tone: "success", title: "Space updated", description: v.name });
          onClose();
        },
        onError: fail,
      });
    else
      create.mutate(payload, {
        onSuccess: (created) => {
          toast({ tone: "success", title: "Space created", description: created.name });
          onClose();
          onCreated?.(created);
        },
        onError: fail,
      });
  });

  const categoryName = SPACE_CATEGORY_OPTIONS.find((o) => o.value === live.categoryId)?.label;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      label={editing ? "Edit space" : "Create space"}
      placement="right"
      dismissible={!saving}
    >
      <form
        onSubmit={submit}
        noValidate
        className="flex h-full min-h-0 flex-col"
      >
        <DialogHeader title={editing ? "Edit Space" : "Create Space"} onClose={onClose} />

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {editing && (
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-subtle">Preview</p>
              {/* Live preview of the space header as members will see it. */}
              <div className="overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cover?.url ?? SPACE_COVER} alt="" className="h-24 w-full object-cover" />
                <div className="bg-brand-50/60 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-heading text-lg font-medium">{live.name || "Space name"}</p>
                    {categoryName && <Badge tone="violet">{categoryName}</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{live.description || "Description"}</p>
                </div>
              </div>
            </div>
          )}
          <div>
            <span className={label}>Space Cover Image</span>
            <CoverPicker value={cover} onChange={setCover} />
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
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving} disabled={editing && !isDirty && !coverChanged}>
            {editing ? "Save Changes" : "Create Space"}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
