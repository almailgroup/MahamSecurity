/**
 * /upload/*: presigned upload addresses, like the backend's S3 flow, plus a tiny in-memory "S3" at
 * /__s3/<key> that accepts the browser's PUT and serves the file back (MAHAM_IMAGE_BASE_URL).
 */
import { createHash, randomBytes } from "node:crypto";

import { ALL_TYPES, fail } from "../lib/helpers.mjs";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
// Support, chat and notes also send video, voice and Word files (the backend takes any file).
const FILE_TYPES = [...IMAGE_TYPES, "video/mp4", "video/quicktime", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/webm", "audio/ogg", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/svg+xml"];
const MAX_BYTES = 30 * 1024 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const routes = [
  {
    method: "POST",
    path: "/upload/get-upload-signed-url",
    auth: ALL_TYPES,
    handler(ctx) {
      const files = Array.isArray(ctx.body.files) ? ctx.body.files : [];
      if (files.length === 0) fail(422, { files: "Files are required." });
      const data = files.map((file) => {
        if (!FILE_TYPES.includes(file.fileType)) fail(422, { fileType: "File type is not allowed." });
        if (!(Number(file.fileSize) > 0 && Number(file.fileSize) <= MAX_BYTES)) fail(422, { fileSize: "File is too large." });
        const ext = String(file.fileName ?? "").split(".").pop()?.toLowerCase() || "jpg";
        const hash = createHash("md5").update(`${file.fileName}${randomBytes(8).toString("hex")}`).digest("hex");
        const fileKey = `${file.folderName || "profile"}/${Date.now()}_${hash}.${ext}`;
        const url = `${ctx.origin}/__s3/${fileKey}?X-Amz-Expires=60&X-Amz-Signature=FAKE${hash.slice(0, 16)}`;
        return { url, fileKey };
      });
      return { data };
    },
  },
  {
    method: "POST",
    path: "/upload/generate-s3-thumbnail",
    auth: ALL_TYPES,
    handler(ctx) {
      const key = String(ctx.body.s3Key ?? "");
      const file = ctx.state.files.get(key);
      if (!file) fail(404, "File not found");
      const slash = key.lastIndexOf("/");
      const name = key.slice(slash + 1);
      const thumbnailKey = `${key.slice(0, slash)}/thumbnail/${name.slice(0, name.lastIndexOf("."))}.webp`;
      // No resizing here: the "thumbnail" is the same picture.
      ctx.state.files.set(thumbnailKey, file);
      return { data: { thumbnailKey } };
    },
  },
  {
    prefix: "/__s3/",
    async handler({ req, res, url, method, state, readRaw }) {
      const key = decodeURIComponent(url.pathname.slice("/__s3/".length));
      if (method === "OPTIONS") {
        res.writeHead(204, cors);
        res.end();
        return;
      }
      if (method === "PUT") {
        const body = await readRaw(req, MAX_BYTES);
        state.files.set(key, { type: String(req.headers["content-type"] ?? "application/octet-stream"), body });
        res.writeHead(200, { ...cors, ETag: `"${createHash("md5").update(body).digest("hex")}"` });
        res.end();
        return;
      }
      const file = state.files.get(key);
      if (!file || (method !== "GET" && method !== "HEAD")) {
        res.writeHead(404, cors);
        res.end();
        return;
      }
      res.writeHead(200, { ...cors, "Content-Type": file.type, "Content-Length": file.body.length, "Cache-Control": "no-store" });
      res.end(method === "HEAD" ? undefined : file.body);
    },
  },
];

export default routes;
