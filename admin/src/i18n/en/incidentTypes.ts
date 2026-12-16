/** Incident types: the kinds of incident people choose when they file a report. */
export const incidentTypes = {
  add: "Add incident type",
  caption: "Incident types",
  results: { one: "{count} incident type", other: "{count} incident types" },
  filters: {
    label: "Find incident types",
    search: "Search",
    searchHelp: "A name in any language.",
    status: "Status",
    pageSize: "Rows per page",
  },
  list: {
    name: "Name",
    translations: "Other languages",
    status: "Status",
    edit: "Edit",
    editLabel: "Edit {name}",
  },
  status: {
    on: "On",
    off: "Off",
    turnOn: "Turn on",
    turnOff: "Turn off",
    turnOnLabel: "Turn on {name}",
    turnOffLabel: "Turn off {name}",
  },
  empty: {
    none: "No incident types yet. Add the first one.",
    filtered: "No incident types match these filters.",
  },
  form: {
    addTitle: "Add incident type",
    editTitle: "Edit {name}",
    intro: "A name in each of the four languages. People see the one their app is set to.",
    name: "Name in {lang}",
    nameHelp: "2 to 50 characters: letters, numbers, spaces, . - _",
    saveAdd: "Add incident type",
    saveEdit: "Save changes",
    cancel: "Cancel",
    added: "Incident type added.",
    updated: "Incident type saved.",
  },
  noDelete: "Incident types cannot be deleted, because reports use them. Turn one off to stop people choosing it.",
  errors: {
    required: "Enter the name.",
    short: "The name needs at least 2 characters.",
    long: "The name can be at most 50 characters.",
    characters: "Use only letters, numbers, spaces and . - _",
    marks:
      "The server does not accept vowel signs or other marks in names yet (such as ि, ी, े or ً, ّ). Write the name without them.",
  },
} as const;
