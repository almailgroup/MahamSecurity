sealed class SosEvent {}

final class IsSos extends SosEvent {
  final bool isSos;

  IsSos(this.isSos);
}
