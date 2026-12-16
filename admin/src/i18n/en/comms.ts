/** Shared by support tickets, chat, notes, SOS, feedback and notifications. */
export const comms = {
  live: {
    off: "Live updates are off. New messages appear when you refresh.",
    refresh: "Refresh",
  },
  export: {
    excel: "Download Excel",
    pdf: "Download PDF",
    done: "{name} is downloading.",
  },
  files: {
    attach: "Add files",
    picked: "Files to send",
    uploading: "Uploading…",
    ready: "Ready to send",
    failed: "Upload failed. Remove it and add it again.",
    remove: "Remove {name}",
    tooMany: "You can add up to {count} files.",
    wrongType: "{name} cannot be sent. Use a picture, video, voice note, PDF or Word file.",
    tooBig: "{name} is too big. The limit for this kind of file is {size} MB.",
    waitForUpload: "Wait until the files have finished uploading.",
    removeFailed: "Remove the files that failed to upload, then send.",
    supportLimits: "Up to 5 files: pictures (JPG, PNG, WebP) up to 5 MB; videos, PDF and Word files up to 30 MB.",
    chatLimits: "Up to 5 files: pictures up to 5 MB, voice notes up to 15 MB, videos, PDF and Word files up to 30 MB.",
    notesLimits: "Up to 5 files: pictures (JPG, PNG, WebP) or PDF, up to 5 MB each.",
  },
  media: {
    openImage: "Open picture {name}",
    downloadImage: "Download picture",
    download: "Download {name}",
    voice: "Voice note",
    play: "Play {name}",
  },
  map: {
    place: "Location",
    google: "Open in Google Maps",
    osm: "Open in OpenStreetMap",
  },
  emoji: {
    button: "Emoji",
    label: "Pick an emoji",
  },
} as const;
