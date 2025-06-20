sealed class ProfileEvent {}

final class SetProfileList extends ProfileEvent {
  SetProfileList();
}

final class UserLogoutRequested extends ProfileEvent {
  UserLogoutRequested();
}

final class DeActiveAccount extends ProfileEvent {
  DeActiveAccount();
}
