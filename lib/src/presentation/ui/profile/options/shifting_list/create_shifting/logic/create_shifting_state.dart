import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class CreateShiftingState extends Equatable {
  final List<String> shiftingTypeList;
  final String? selectShiftingType;
  final String? fromTime;
  final String? toTime;
  final String? shiftingId;
  final List<SiteData> sitesList;
  final SiteData? selectSite;
  final bool isValid;
  final CreateShiftingType createShiftingType;
  final ProgressStatus<bool>? status;

  @override
  List<Object?> get props => [
    shiftingTypeList,
    selectShiftingType,
    fromTime,
    toTime,
    sitesList,
    selectSite,
    createShiftingType,
    status,
    shiftingId,
  ];

  const CreateShiftingState({
    this.shiftingTypeList = const [],
    this.sitesList = const [],
    this.selectShiftingType,
    this.fromTime,
    this.toTime,
    this.selectSite,
    this.shiftingId,
    this.createShiftingType = CreateShiftingType.create,
    this.isValid = false,
    this.status,
  });

  CreateShiftingState copyWith({
    List<String>? shiftingTypeList,
    String? selectShiftingType,
    String? fromTime,
    String? toTime,
    String? shiftingId,
    List<SiteData>? sitesList,
    SiteData? selectSite,
    bool? isValid,
    CreateShiftingType? createShiftingType,
    ProgressStatus<bool>? status,
  }) {
    return CreateShiftingState(
      shiftingTypeList: shiftingTypeList ?? this.shiftingTypeList,
      selectShiftingType: selectShiftingType ?? this.selectShiftingType,
      fromTime: fromTime ?? this.fromTime,
      toTime: toTime ?? this.toTime,
      sitesList: sitesList ?? this.sitesList,
      selectSite: selectSite ?? this.selectSite,
      shiftingId: shiftingId ?? this.shiftingId,
      isValid: isValid ?? this.isValid,
      createShiftingType: createShiftingType ?? this.createShiftingType,
      status: status ?? this.status,
    );
  }
}
