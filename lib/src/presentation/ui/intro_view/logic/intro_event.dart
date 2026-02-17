import 'package:flutter/cupertino.dart';

sealed class IntroEvent {
  const IntroEvent();
}

final class SetIntroList extends IntroEvent {
  final BuildContext context;

  const SetIntroList(this.context);
}

final class PageChanged extends IntroEvent {
  final int index;

  const PageChanged(this.index);
}

final class SkippedPressed extends IntroEvent {
  const SkippedPressed();
}

final class LanguageChanged extends IntroEvent {
  final String language;

  const LanguageChanged(this.language);
}
