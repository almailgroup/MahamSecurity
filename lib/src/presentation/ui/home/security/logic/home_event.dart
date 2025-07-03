import 'package:geolocator/geolocator.dart';

sealed class HomeEvent {
  const HomeEvent();
}

class TimerTicked extends HomeEvent {
  const TimerTicked();
}

class CurrentLocation extends HomeEvent {
  final bool isGuardType;
  final Position? position;
  final bool? isHome;

  const CurrentLocation(this.isGuardType, this.position, this.isHome);
}

final class GuardCheckIn extends HomeEvent {
  const GuardCheckIn();
}

final class GuardCheckOut extends HomeEvent {
  const GuardCheckOut();
}

final class RunningSchedule extends HomeEvent {
  const RunningSchedule();
}

final class GuardAttendanceEvent extends HomeEvent {
  GuardAttendanceEvent();
}

final class TodayShiftListEvent extends HomeEvent {
  TodayShiftListEvent();
}

final class GetDashboardData extends HomeEvent {
  GetDashboardData();
}
