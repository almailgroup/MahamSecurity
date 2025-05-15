sealed class ProfileEvent {}

final class SetProfileList extends ProfileEvent {
  SetProfileList();
}

final class UserLoggedOut extends ProfileEvent {
  UserLoggedOut();
}
