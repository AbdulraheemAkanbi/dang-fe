import { ApiError } from "./core/api-error";
import { http } from "./core/http-client";
import { uploadTicketSchema } from "./contracts/content.contract";

export type UploadPurpose =
  | "CONTENT_COVER"
  | "CONTENT_AUDIO"
  | "SPACE_COVER"
  | "EVENT_COVER"
  | "ANNOUNCEMENT_IMAGE"
  | "COURSE_COVER"
  | "COURSE_VIDEO"
  | "COURSE_RESOURCE"
  | "DROP_IMAGE"
  | "POST_MEDIA"
  | "BRANDING_IMAGE"
  | "SUPPORT_ATTACHMENT"
  | "CHALLENGE_COVER"
  | "BADGE_IMAGE"
  | "PLAN_ICON"
  | "MEMBER_MESSAGE_ATTACHMENT";

/**
 * `POST /uploads` → PUT the bytes to the presigned URL (with exactly the headers returned) →
 * `POST /uploads/{id}/confirm`. Resolves to the confirmed upload id that other endpoints take.
 */
export const uploadsService = {
  async upload(file: Blob, purpose: UploadPurpose): Promise<string> {
    const ticket = await http.post("/uploads", {
      body: {
        purpose,
        contentType: file.type || "application/octet-stream",
        sizeBytes: file.size,
      },
      schema: uploadTicketSchema,
    });
    if (!ticket.id || !ticket.url)
      throw new ApiError(0, "The server didn’t say where to upload the file.");
    let put: Response;
    try {
      put = await fetch(ticket.url, {
        method: ticket.method,
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          ...ticket.headers,
        },
        body: file,
      });
    } catch {
      throw new ApiError(
        0,
        "Couldn’t upload the file. Check your connection and try again.",
      );
    }
    if (!put.ok)
      throw new ApiError(put.status, "The file upload was refused. Try again.");
    await http.post(`/uploads/${encodeURIComponent(ticket.id)}/confirm`);
    return ticket.id;
  },

  /** For a `data:` or `blob:` URL the editor holds (cover previews, picked audio). */
  async uploadFromUrl(url: string, purpose: UploadPurpose): Promise<string> {
    const blob = await fetch(url).then((r) => r.blob());
    return uploadsService.upload(blob, purpose);
  },
};

/** True for a file still in the browser (not yet uploaded). */
export const isLocalFile = (url: string | undefined): url is string =>
  Boolean(url && (url.startsWith("data:") || url.startsWith("blob:")));
