import 'package:equatable/equatable.dart';

final class SosState extends Equatable {
  final bool isSos;

  @override
  List<Object?> get props => [isSos];

  const SosState({this.isSos = false});

  SosState copyWith({bool? isSos}) {
    return SosState(isSos: isSos ?? this.isSos);
  }
}
