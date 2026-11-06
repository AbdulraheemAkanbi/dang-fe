"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, Plus, RotateCcw, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDayMonthYear } from "@/lib/format";
import { useToastStore } from "@/stores/toast-store";
import { SPACE_CATEGORY_OPTIONS } from "../../data/options";
import { useSpace, useUpdateSpace } from "../../hooks/use-community";
import {
  guidelinesSchema,
  type GuidelinesValues,
} from "../../schemas/guidelines.schema";
import {
  spaceFormSchema,
  type SpaceFormValues,
} from "../../schemas/space-form.schema";
import type { Space } from "../../type";
import { SPACE_COVER } from "../../data/mock";
import { CoverPicker, type CoverValue } from "../cover-picker";
import { SpaceDangerDialogs } from "./space-danger-dialogs";

function EditLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[13px] font-medium text-brand-500 hover:underline"
    >
      Edit
    </button>
  );
}

function ReadRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[140px_1fr] sm:gap-4">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function InformationCard({ space }: { space: Space }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateSpace(space.id);
  const toast = useToastStore((s) => s.push);
  const initialCover = space.coverUrl !== SPACE_COVER ? { url: space.coverUrl, fileName: space.coverFileName } : null;
  const [cover, setCover] = useState<CoverValue | null>(initialCover);
  const values: SpaceFormValues = {
    name: space.name,
    description: space.description,
    categoryId: space.category.id,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SpaceFormValues>({
    resolver: zodResolver(spaceFormSchema),
    values,
  });

  const cancel = () => {
    reset(values);
    setCover(initialCover);
    setEditing(false);
  };

  const save = handleSubmit((form) =>
    update.mutate({ ...form, coverUrl: cover?.url ?? SPACE_COVER, coverFileName: cover?.fileName ?? "default-cover.jpg" }, {
      onSuccess: () => {
        toast({ tone: "success", title: "Space updated" });
        setEditing(false);
      },
      onError: () =>
        toast({
          tone: "error",
          title: "Couldn’t save changes",
          description: "Please try again.",
        }),
    })
  );

  return (
    <Card>
      <CardHeader
        title="Space Information"
        className="border-b border-line"
        action={!editing && <EditLink onClick={() => setEditing(true)} />}
      />
      {editing ? (
        <form onSubmit={save} noValidate className="space-y-5 p-5">
          <FormField label="Name" required error={errors.name?.message}>
            {(c) => <Input {...c} {...register("name")} />}
          </FormField>
          <FormField
            label="Category"
            required
            error={errors.categoryId?.message}
          >
            {(c) => (
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <Select
                    {...c}
                    placeholder="Select a category"
                    options={SPACE_CATEGORY_OPTIONS}
                    {...field}
                  />
                )}
              />
            )}
          </FormField>
          <FormField
            label="Description"
            required
            error={errors.description?.message}
          >
            {(c) => <Textarea {...c} {...register("description")} />}
          </FormField>
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink">Cover image</p>
            <CoverPicker value={cover} onChange={setCover} />
            {!cover && <p className="mt-1.5 text-xs text-ink-subtle">Without an upload the space uses the default DANG cover.</p>}
          </div>
          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={cancel}
              disabled={update.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={update.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      ) : (
        <dl className="space-y-5 p-5">
          <ReadRow label="Name">{space.name}</ReadRow>
          <ReadRow label="Category">{space.category.name}</ReadRow>
          <ReadRow label="Description">{space.description}</ReadRow>
          <ReadRow label="Cover image">
            <span className="flex items-center gap-4">
              <Image
                src={space.coverUrl} unoptimized={!space.coverUrl.startsWith("/")}
                alt=""
                width={96}
                height={56}
                className="h-14 w-24 rounded-md object-cover"
              />
              <span className="text-[13px] text-ink-muted">
                {space.coverFileName}
              </span>
            </span>
          </ReadRow>
        </dl>
      )}
    </Card>
  );
}

function GuidelinesCard({ space }: { space: Space }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateSpace(space.id);
  const toast = useToastStore((s) => s.push);
  const values: GuidelinesValues = {
    guidelines: space.guidelines.map((text) => ({ text })),
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GuidelinesValues>({
    resolver: zodResolver(guidelinesSchema),
    values,
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "guidelines",
  });

  const cancel = () => {
    reset(values);
    setEditing(false);
  };

  const save = handleSubmit((form) =>
    update.mutate(
      { guidelines: form.guidelines.map((g) => g.text) },
      {
        onSuccess: () => {
          toast({ tone: "success", title: "Guidelines saved" });
          setEditing(false);
        },
        onError: () =>
          toast({
            tone: "error",
            title: "Couldn’t save guidelines",
            description: "Please try again.",
          }),
      }
    )
  );

  return (
    <Card>
      <CardHeader
        title="Space Guidelines"
        className="border-b border-line"
        action={!editing && <EditLink onClick={() => setEditing(true)} />}
      />
      {editing ? (
        <form onSubmit={save} noValidate className="space-y-4 p-5">
          {fields.length === 0 && (
            <p className="text-sm text-ink-subtle">No guidelines yet.</p>
          )}
          <ul className="space-y-3">
            {fields.map((field, index) => (
              <li key={field.id} className="flex items-start gap-3">
                <span className="mt-3 w-5 text-sm text-ink-muted">
                  {index + 1}.
                </span>
                <div className="flex-1">
                  <Input
                    aria-label={`Guideline ${index + 1}`}
                    invalid={Boolean(errors.guidelines?.[index]?.text)}
                    {...register(`guidelines.${index}.text` as const)}
                  />
                  {errors.guidelines?.[index]?.text && (
                    <p className="mt-1 text-xs text-danger">
                      {errors.guidelines[index]?.text?.message}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Remove guideline ${index + 1}`}
                  onClick={() => remove(index)}
                  className="mt-2.5 text-ink-muted hover:text-danger"
                >
                  <Trash2 className="size-5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {errors.guidelines?.root?.message && (
            <p className="text-xs text-danger">
              {errors.guidelines.root.message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline-brand"
              leftIcon={<Plus className="size-4" aria-hidden />}
              onClick={() => append({ text: "" })}
              disabled={fields.length >= 10}
            >
              Add guideline
            </Button>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={cancel}
                disabled={update.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" loading={update.isPending}>
                Save Guidelines
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <ol className="space-y-3 p-5">
          {space.guidelines.map((rule, i) => (
            <li key={`${i}-${rule}`} className="flex items-start gap-3 text-sm">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] text-brand-500">
                {i + 1}
              </span>
              {rule}
            </li>
          ))}
          {space.guidelines.length === 0 && (
            <li className="text-sm text-ink-subtle">No guidelines yet.</li>
          )}
        </ol>
      )}
    </Card>
  );
}

function DetailsCard({ space }: { space: Space }) {
  const rows: readonly (readonly [string, string])[] = [
    ["Created", formatDayMonthYear(space.createdAt)],
    ["Created by", space.createdBy],
    ["Last updated", formatDayMonthYear(space.updatedAt)],
    ["Space ID", space.code],
  ];
  return (
    <Card>
      <CardHeader title="Details" className="border-b border-line" />
      <dl className="space-y-5 p-5">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between gap-4 text-sm"
          >
            <dt className="text-ink-muted">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function DangerZone({ space }: { space: Space }) {
  const [archiving, setArchiving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <Card>
        <CardHeader
          title={<span className="text-danger">Danger zone</span>}
          className="border-b border-line"
        />
        <div className="divide-y divide-line">
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-start gap-3">
              {space.isActive ? (
                <Archive className="mt-0.5 size-4" aria-hidden />
              ) : (
                <RotateCcw className="mt-0.5 size-4" aria-hidden />
              )}
              <div>
                <p className="text-sm font-medium">
                  {space.isActive ? "Archive Space" : "Restore Space"}
                </p>
                <p className="mt-1 text-[13px] text-ink-muted">
                  {space.isActive
                    ? "Remove this space from discovery, you can restore it later"
                    : "Make this space visible in discovery again"}
                </p>
              </div>
            </div>
            <Button variant="outline-brand" onClick={() => (space.isActive ? setArchiving(true) : setRestoring(true))}>
              {space.isActive ? "Archive Space" : "Restore Space"}
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-start gap-3">
              <Trash2 className="mt-0.5 size-4 text-danger" aria-hidden />
              <div>
                <p className="text-sm font-medium text-danger">Delete Space</p>
                <p className="mt-1 text-[13px] text-ink-muted">
                  Permanently delete this space, this action cannot be undone.
                </p>
              </div>
            </div>
            <Button variant="outline-danger" onClick={() => setDeleting(true)}>
              Delete Space
            </Button>
          </div>
        </div>
      </Card>

      <SpaceDangerDialogs
        space={space}
        archiveOpen={archiving}
        deleteOpen={deleting}
        onArchiveClose={() => setArchiving(false)}
        onDeleteClose={() => setDeleting(false)}
        restoreOpen={restoring}
        onRestoreClose={() => setRestoring(false)}
      />
    </>
  );
}

export function SettingsTab({ spaceId }: { spaceId: string }) {
  const { data: space, isPending } = useSpace(spaceId);
  if (isPending) return <Skeleton className="h-96" />;
  if (!space) return null; // the header already shows the not-found state
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <InformationCard space={space} />
        <GuidelinesCard space={space} />
        <DangerZone space={space} />
      </div>
      <DetailsCard space={space} />
    </div>
  );
}
