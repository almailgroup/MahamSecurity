/** Platform settings (GET /admin-setting): the stored row, in minutes. */
const data = {
  adminSetting: {
    supportTicketReminderInterval: 1440,
    supportTicketEscalationInterval: 2880,
    chatMessageEditWindowMinutes: 15,
  },
  messages: {
    en: {
      "setting.fetched_successfully": "Settings fetched successfully",
      "setting.updated_successfully": "Setting updated successfully.",
      "setting.supportTicketReminderLessThanEscalation":
        "Support Ticket Reminder (Minutes) must be less than Support Ticket Escalation (Minutes).",
      "setting.supportTicketReminderInterval_required": "Support ticket reminder interval is required.",
      "setting.supportTicketReminderInterval_min": "Support ticket reminder interval must be at least 5 minutes.",
      "setting.supportTicketReminderInterval_max": "Support ticket reminder interval must not exceed 10080 minutes(7 Days).",
      "setting.supportTicketEscalationInterval_required": "Support ticket escalation interval is required.",
      "setting.supportTicketEscalationInterval_min": "Support ticket escalation interval must be at least 5 minutes.",
      "setting.supportTicketEscalationInterval_max": "Support ticket escalation interval must not exceed 10080 minutes(7 Days).",
      "setting.chatMessageEditWindowMinutes_min": "Chat message edit window must be at least 1 minute.",
      "setting.chatMessageEditWindowMinutes_max": "Chat message edit window cannot exceed 10080 minutes (7 days).",
    },
    ar: {
      "setting.fetched_successfully": "تم جلب الإعدادات بنجاح",
      "setting.updated_successfully": "تم تحديث الإعداد بنجاح",
      "setting.supportTicketReminderLessThanEscalation":
        "يجب أن يكون تذكير لتذكرة الدعم (بالدقائق) أقل من تصعيد لتذكرة الدعم (بالدقائق).",
      "setting.supportTicketReminderInterval_required": "الفاصل الزمني لتذكير تذكرة الدعم مطلوب.",
      "setting.supportTicketReminderInterval_min": "يجب أن يكون الفاصل الزمني لتذكير تذكرة الدعم 5 دقائق على الأقل.",
      "setting.supportTicketReminderInterval_max": "يجب ألا يتجاوز الفاصل الزمني لتذكير تذكرة الدعم 10080 دقيقة (7 أيام).",
      "setting.supportTicketEscalationInterval_required": "الفاصل الزمني لتصعيد تذكرة الدعم مطلوب.",
      "setting.supportTicketEscalationInterval_min": "يجب أن يكون الفاصل الزمني لتصعيد تذكرة الدعم 5 دقائق على الأقل.",
      "setting.supportTicketEscalationInterval_max": "يجب ألا يتجاوز الفاصل الزمني لتصعيد تذكرة الدعم 10080 دقيقة (7 أيام).",
      "setting.chatMessageEditWindowMinutes_min": "يجب أن تكون نافذة تعديل رسالة الدردشة دقيقة واحدة على الأقل.",
      "setting.chatMessageEditWindowMinutes_max": "لا يمكن أن تتجاوز نافذة تعديل رسالة الدردشة 10080 دقيقة (7 أيام).",
    },
  },
};

export default data;
