sealed class IntroEvent {
  const IntroEvent();
}

final class SetIntroList extends IntroEvent {
  const SetIntroList();
}

final class PageChanged extends IntroEvent {
  final int index;

  const PageChanged(this.index);
}

final class SkippedPressed extends IntroEvent {
  const SkippedPressed();
}
