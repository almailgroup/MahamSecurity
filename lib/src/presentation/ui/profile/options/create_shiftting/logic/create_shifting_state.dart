import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/utils/enum.dart';

final class CreateShiftingState extends Equatable {
  final List<String> shiftingTypeList;
  final String? selectShiftingType;
  final String? fromTime;
  final String? toTime;

  @override
  List<Object?> get props => [shiftingTypeList, selectShiftingType,fromTime,toTime,];

  const CreateShiftingState({this.shiftingTypeList = const [], this.selectShiftingType,this.fromTime,this.toTime,});

  CreateShiftingState copyWith({List<String>? shiftingTypeList, String? selectShiftingType, String? fromTime, String? toTime,}) {
    return CreateShiftingState(
      shiftingTypeList: shiftingTypeList ?? this.shiftingTypeList,
      selectShiftingType: selectShiftingType ?? this.selectShiftingType,
      fromTime: fromTime ?? this.fromTime,
      toTime: toTime ?? this.toTime,
    );
  }
}
