sealed class SettingsEvent {}

final class SetSettingsList extends SettingsEvent {
  SetSettingsList();
}

class SettingsNotificationsStatusChanged extends SettingsEvent {
  SettingsNotificationsStatusChanged({required this.status});

  final bool status;
}
