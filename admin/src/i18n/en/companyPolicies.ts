/** Policies in the Company and Site panels (C8b): what the company writes, and what was sent to the reader. */
export const companyPolicies = {
  pages: {
    policies: "Policies",
    policyNew: "Add policy",
  },
  menu: {
    policies: "Policies",
  },
  permissions: {
    policy_create_list: "Policies: open the page",
    policy_list: "Policies: see the page",
    policy_List: "Policies: list what the company wrote",
    add_policy: "Policies: add",
    edit_policy: "Policies: edit",
    delete_policy: "Policies: delete",
    policy_status: "Policies: show or hide",
    status_policy: "Policies: show or hide (older key)",
  },
  views: {
    label: "Show",
    created: "Our policies",
    assigned: "Sent to me",
  },
  intro: "Policies your company wrote for its staff, sites, site supervisors or employees. They show in their apps; nobody is asked to accept them.",
  newIntro: "Write a policy for your staff, sites, site supervisors or employees. It shows in their apps; nobody is asked to accept it.",
  assignedIntro: "Policies sent to you, newest first. Open one to read it.",
  siteIntro: "Policies sent to your site, newest first. Open one to read it.",
  listNeedsKey: "Your role can open this page but not list the company's policies: that needs the permission “{permission}”. Ask the company owner.",
  form: {
    templateSection: "Start from a template",
    templateHelp:
      "Optional. Choosing one fills in the empty titles with the template's titles; you still write the text. It cannot be changed later, and each template can be sent only once to the same people.",
  },
  hide: {
    title: "Hide “{name}”?",
    message: "It disappears from the apps of the people it was sent to, until you show it again.",
    confirm: "Hide policy",
    cancel: "Keep showing",
  },
  errors: {
    templateUsedAll: "This template was already sent to every staff role. Choose another template, or none.",
    templateUsedSome: "This template was already sent to some staff roles, so it cannot also go to every role. Tick only the other roles.",
    templateUsedRoles: "This template was already sent to these roles: {roles}. Untick them, or choose another template.",
    templateUsed: "This template was already sent to these people. Choose another template, or none.",
  },
  reading: {
    search: "Search policies",
    results: { one: "{count} policy", other: "{count} policies" },
    empty: "No policies have been sent to you yet.",
    emptySite: "No policies have been sent to your site yet.",
    filtered: "No policies match this search.",
    read: "Read",
    readLabel: "Read {name}",
    newMark: "New",
    newHelp: "“New” marks a policy sent or changed in the last 30 days that you have not opened on this device yet.",
    sent: "Sent {date}",
    changed: "Changed {date}",
    from: "From {name}",
  },
  details: {
    sentBy: "Sent by {name} on {date}.",
    sentOn: "Sent on {date}.",
    changedOn: "Last changed on {date}.",
  },
} as const;
