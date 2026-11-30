import 'package:security_saas/src/data/services/network/response/leave_setting.dart';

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

final class GetData extends LeaveSettingEvent {
  final void Function(LeaveData?) callback;

  GetData(this.callback);
}
