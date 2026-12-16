/** Website pages: Privacy policy, Terms and conditions, End user licence agreement. */
export const cms = {
  names: {
    privacy: "Privacy policy",
    terms: "Terms and conditions",
    licence: "End user licence agreement",
  },
  card: {
    written: { one: "Written in {count} of 4 languages", other: "Written in {count} of 4 languages" },
    edit: "Edit",
    view: "View",
    editLabel: "Edit {name}",
    viewLabel: "View {name}",
    failed: "This page could not be loaded.",
  },
  where: "These texts show on the public pages of the Maham website. The company apps use each company's own pages.",
  editor: {
    intro: "Write the page in all four languages. Each visitor sees the language they chose on the website.",
    text: "Page text",
    textHelp: "At most {max} characters of text in each language.",
    save: "Save page",
    cancel: "Back to pages",
    saved: "{name} saved.",
    readOnly: "You can read this page. Changing it needs the permission “Edit website pages”.",
  },
  errors: {
    required: "Write the text, or add a picture.",
    tooLong: "The text can be at most 5000 characters.",
  },
} as const;
