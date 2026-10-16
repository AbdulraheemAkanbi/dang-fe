"use client";

import { Eye, EyeOff, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  type DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

interface Props {
  published: boolean;
  onEdit: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onDelete: () => void;
}

export function CourseActionsMenu({
  published,
  onEdit,
  onPublish,
  onUnpublish,
  onDelete,
}: Props) {
  const items: DropdownMenuItem[] = [
    {
      id: "edit",
      label: "Edit course",
      icon: <Pencil className="size-4" aria-hidden />,
      onSelect: onEdit,
    },
    published
      ? {
          id: "unpublish",
          label: "Unpublish course",
          icon: <EyeOff className="size-4" aria-hidden />,
          onSelect: onUnpublish,
        }
      : {
          id: "publish",
          label: "Publish course",
          icon: <Eye className="size-4" aria-hidden />,
          onSelect: onPublish,
        },
    {
      id: "delete",
      label: "Delete course",
      tone: "danger",
      icon: <Trash2 className="size-4" aria-hidden />,
      onSelect: onDelete,
    },
  ];
  return (
    <DropdownMenu
      label="Course actions"
      items={items}
      triggerClassName="flex size-11 items-center justify-center rounded-lg border border-brand-500 bg-white text-brand-500 hover:bg-brand-50"
      trigger={<MoreHorizontal className="size-5" aria-hidden />}
    />
  );
}
