import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class ShiftState extends Equatable {
  final List<ShiftModel>? shiftList;

  @override
  List<Object?> get props => [shiftList];

  const ShiftState({this.shiftList});

  ShiftState copyWith({List<ShiftModel>? shiftList}) {
    return ShiftState(shiftList: shiftList ?? this.shiftList);
  }
}
