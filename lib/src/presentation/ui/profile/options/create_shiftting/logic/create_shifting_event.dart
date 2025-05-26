import 'package:security_saas/src/presentation/presentation.dart';

sealed class CreateShiftingEvent {}

final class SetCreateShiftingList extends CreateShiftingEvent {
  SetCreateShiftingList();
}

final class GetSitesList extends CreateShiftingEvent {
  GetSitesList();
}

final class ChangeDropdownValue extends CreateShiftingEvent {
  final String? type;
  final ShiftingDropdownType shiftingDropdownType;

  ChangeDropdownValue({required this.type, required this.shiftingDropdownType});
}

final class ChangeTime extends CreateShiftingEvent {
  final String? value;
  final TimeType type;

  ChangeTime({required this.value, required this.type});
}
