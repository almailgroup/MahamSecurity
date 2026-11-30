sealed class LanguageEvent {}

final class SetLanguageList extends LanguageEvent {
  SetLanguageList();
}

class LanguageSelected extends LanguageEvent {
  final String languageCode;

  LanguageSelected(this.languageCode);
}
