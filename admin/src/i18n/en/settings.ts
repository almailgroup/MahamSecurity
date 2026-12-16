export const settings = {
  tickets: {
    title: "Support tickets",
    description: "Timing for support tickets that are handed to a sub admin.",
  },
  chat: {
    title: "Chat",
    description: "Rules for messages in the chat.",
  },
  reminder: {
    label: "Remind the sub admin after",
    help: "If a support ticket handed to a sub admin gets no answer in this time, they are reminded, and again after the same time.",
  },
  escalation: {
    label: "Give the ticket back after",
    help: "If the sub admin has still not acted after this time, the ticket goes back to the platform owner and everyone involved is told.",
  },
  chatEdit: {
    label: "Messages can be changed for",
    help: "How long after sending a chat message its sender can still change it.",
  },
  amount: "Number",
  unit: "Unit",
  units: {
    minutes: "Minutes",
    hours: "Hours",
    days: "Days",
  },
  range: {
    reminder: "From 5 minutes to 7 days.",
    escalation: "From 5 minutes to 7 days.",
    chatEdit: "From 1 minute to 7 days.",
  },
  readOnly: "You can look at these settings but not change them, because your role does not include changing settings.",
  save: "Save settings",
  saved: "The settings are saved.",
  loadFailed: "The settings could not be loaded.",
  errors: {
    required: "Enter a number.",
    wholeNumber: "Enter a whole number, like 30.",
    range: {
      reminder: "Choose a time from 5 minutes to 7 days.",
      escalation: "Choose a time from 5 minutes to 7 days.",
      chatEdit: "Choose a time from 1 minute to 7 days.",
    },
    reminderBeforeEscalation: "The reminder must come before the ticket is given back. Choose a shorter time here or a longer one below.",
  },
} as const;
