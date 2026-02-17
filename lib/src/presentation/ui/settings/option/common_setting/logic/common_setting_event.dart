sealed class CommonSettingEvent {}

final class AttendanceSettingEvent extends CommonSettingEvent {
  AttendanceSettingEvent();
}

final class AttendanceOnChangeEvent extends CommonSettingEvent {
  final String value;

  AttendanceOnChangeEvent(this.value);
}

final class GetAttendanceSettingEvent extends CommonSettingEvent {
  GetAttendanceSettingEvent();
}
