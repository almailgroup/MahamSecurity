import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class CreateShiftingState extends Equatable {
  final List<String> shiftingTypeList;
  final String? selectShiftingType;
  final String? fromTime;
  final String? toTime;
  final List<String> sitesList;
  final String? selectSite;
  final bool isValid;
  final CreateShiftingType createShiftingType;

  @override
  List<Object?> get props => [
    shiftingTypeList,
    selectShiftingType,
    fromTime,
    toTime,
    sitesList,
    selectSite,
    createShiftingType,
  ];

  const CreateShiftingState({
    this.shiftingTypeList = const [],
    this.sitesList = const [],
    this.selectShiftingType,
    this.fromTime,
    this.toTime,
    this.selectSite,
    this.createShiftingType = CreateShiftingType.create,
    this.isValid = false,
  });

  CreateShiftingState copyWith({
    List<String>? shiftingTypeList,
    String? selectShiftingType,
    String? fromTime,
    String? toTime,
    List<String>? sitesList,
    String? selectSite,
    bool? isValid,
    CreateShiftingType? createShiftingType,
  }) {
    return CreateShiftingState(
      shiftingTypeList: shiftingTypeList ?? this.shiftingTypeList,
      selectShiftingType: selectShiftingType ?? this.selectShiftingType,
      fromTime: fromTime ?? this.fromTime,
      toTime: toTime ?? this.toTime,
      sitesList: sitesList ?? this.sitesList,
      selectSite: selectSite ?? this.selectSite,
      isValid: isValid ?? this.isValid,
      createShiftingType: createShiftingType ?? this.createShiftingType,
    );
  }
}
