sealed class HomeEvent {
  const HomeEvent();
}

final class CheckInEvent extends HomeEvent {
  const CheckInEvent();
}

class TimerTicked extends HomeEvent {
  const TimerTicked();
}

class CurrentLocation extends HomeEvent {
  final bool isGuardType;

  const CurrentLocation(this.isGuardType);
}

class LogsList extends HomeEvent {
  const LogsList();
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

final class GetCountryEvent extends HomeEvent {
  const GetCountryEvent();
}

final class GetStateEvent extends HomeEvent {
  final String countryId;

  const GetStateEvent(this.countryId);
}

final class GetCityEvent extends HomeEvent {
  final String stateId;

  const GetCityEvent(this.stateId);
}

final class GuardAttendanceEvent extends HomeEvent {
  GuardAttendanceEvent();
}
