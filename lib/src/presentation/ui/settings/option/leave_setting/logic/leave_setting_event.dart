sealed class LeaveSettingEvent {}

final class SaveLeaveSetting extends LeaveSettingEvent {
  SaveLeaveSetting();
}

final class OnAnnualPaidLeaveChanged extends LeaveSettingEvent {
  String value;

  OnAnnualPaidLeaveChanged(this.value);
}

final class OnAnnualCompOffLeaveChanged extends LeaveSettingEvent {
  String value;

  OnAnnualCompOffLeaveChanged(this.value);
}

final class OnAnnualFloaterLeaveChanged extends LeaveSettingEvent {
  String value;

  OnAnnualFloaterLeaveChanged(this.value);
}
