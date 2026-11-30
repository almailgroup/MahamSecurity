import 'package:security_saas/src/data/model/site_list_model.dart';

sealed class SelfieReminderSettingsEvent {}

final class LoadSettingsEvent extends SelfieReminderSettingsEvent {}

final class ToggleCompanyReminderEvent extends SelfieReminderSettingsEvent {
  final bool enabled;
  ToggleCompanyReminderEvent(this.enabled);
}

final class ChangeCompanyReminderCountEvent extends SelfieReminderSettingsEvent {
  final String count;
  ChangeCompanyReminderCountEvent(this.count);
}

final class ChangeCompanyActionTimeoutEvent extends SelfieReminderSettingsEvent {
  final String timeout;
  ChangeCompanyActionTimeoutEvent(this.timeout);
}

final class ChangeCompanyWarningUploadEvent extends SelfieReminderSettingsEvent {
  final String minutes;
  ChangeCompanyWarningUploadEvent(this.minutes);
}

final class ChangeCompanyResendCooldownEvent extends SelfieReminderSettingsEvent {
  final String minutes;
  ChangeCompanyResendCooldownEvent(this.minutes);
}

final class AddSiteOverrideEvent extends SelfieReminderSettingsEvent {
  final SiteData site;
  AddSiteOverrideEvent(this.site);
}

final class RemoveSiteOverrideEvent extends SelfieReminderSettingsEvent {
  final String siteId;
  RemoveSiteOverrideEvent(this.siteId);
}

final class ToggleSiteOverrideReminderEvent extends SelfieReminderSettingsEvent {
  final String siteId;
  final bool enabled;
  ToggleSiteOverrideReminderEvent(this.siteId, this.enabled);
}

final class ChangeSiteOverrideReminderCountEvent extends SelfieReminderSettingsEvent {
  final String siteId;
  final String count;
  ChangeSiteOverrideReminderCountEvent(this.siteId, this.count);
}

final class ChangeSiteOverrideActionTimeoutEvent extends SelfieReminderSettingsEvent {
  final String siteId;
  final String timeout;
  ChangeSiteOverrideActionTimeoutEvent(this.siteId, this.timeout);
}

final class ChangeSiteOverrideWarningUploadEvent extends SelfieReminderSettingsEvent {
  final String siteId;
  final String minutes;
  ChangeSiteOverrideWarningUploadEvent(this.siteId, this.minutes);
}

final class ChangeSiteOverrideResendCooldownEvent extends SelfieReminderSettingsEvent {
  final String siteId;
  final String minutes;
  ChangeSiteOverrideResendCooldownEvent(this.siteId, this.minutes);
}

final class SaveSettingsEvent extends SelfieReminderSettingsEvent {}
