sealed class ProfileEvent {}

final class UserLogoutRequested extends ProfileEvent {
  UserLogoutRequested();
}

final class DeActiveAccount extends ProfileEvent {
  DeActiveAccount();
}
