sealed class SosEvent {}

final class IsSos extends SosEvent {
  final bool isSos;

  IsSos(this.isSos);
}

final class StartSos extends SosEvent {
  StartSos();
}

final class SendSos extends SosEvent {
  SendSos();
}

final class StopSos extends SosEvent {
  StopSos();
}

final class OnMessageChange extends SosEvent {
  final String message;

  OnMessageChange(this.message);
}

final class FetchCurrentLocation extends SosEvent {
  FetchCurrentLocation();
}

final class WindowExpired extends SosEvent {
  WindowExpired();
}

final class SosValidationError extends SosEvent {
  final String error;

  SosValidationError(this.error);
}
