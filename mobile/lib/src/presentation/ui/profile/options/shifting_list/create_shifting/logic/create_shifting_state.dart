import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/utils/enum.dart';

final class CreateShiftingState extends Equatable {
  final List<String> shiftingTypeList;
  final String? selectShiftingType;
  final String? fromTime;
  final String? toTime;
  final String? shiftingId;
  final String? siteId;
  final List<SiteData> sitesList;
  final SiteData? selectSite;
  final bool isValid;
  final bool sitesLoaded;
  final CreateShiftingType createShiftingType;
  final ProgressStatus<bool>? status;

  bool get hasActiveSite => sitesList.any((e) => e.isActive == ActiveStatus.active.value);

  bool get hasInactiveAssignedSite {
    if (siteId.isNullOrEmpty) return false;
    final assignedSite = sitesList.firstWhereOrNull((e) => e.id == siteId);
    return assignedSite == null || assignedSite.isActive != ActiveStatus.active.value;
  }

  bool get hasMissingPrerequisites {
    if (createShiftingType == CreateShiftingType.create) {
      return !hasActiveSite;
    }
    return !hasActiveSite || hasInactiveAssignedSite;
  }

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
    siteId,
    sitesLoaded,
  ];

  const CreateShiftingState({
    this.shiftingTypeList = const [],
    this.sitesList = const [],
    this.selectShiftingType,
    this.fromTime,
    this.toTime,
    this.selectSite,
    this.shiftingId,
    this.siteId,
    this.createShiftingType = CreateShiftingType.create,
    this.isValid = false,
    this.sitesLoaded = false,
    this.status,
  });

  CreateShiftingState copyWith({
    List<String>? shiftingTypeList,
    String? selectShiftingType,
    String? fromTime,
    String? toTime,
    bool clearToTime = false,
    String? shiftingId,
    String? siteId,
    List<SiteData>? sitesList,
    SiteData? selectSite,
    bool? isValid,
    bool? sitesLoaded,
    CreateShiftingType? createShiftingType,
    ProgressStatus<bool>? status,
  }) {
    return CreateShiftingState(
      shiftingTypeList: shiftingTypeList ?? this.shiftingTypeList,
      selectShiftingType: selectShiftingType ?? this.selectShiftingType,
      fromTime: fromTime ?? this.fromTime,
      toTime: clearToTime ? null : (toTime ?? this.toTime),
      shiftingId: shiftingId ?? this.shiftingId,
      siteId: siteId ?? this.siteId,
      sitesList: sitesList ?? this.sitesList,
      selectSite: selectSite ?? this.selectSite,
      isValid: isValid ?? this.isValid,
      sitesLoaded: sitesLoaded ?? this.sitesLoaded,
      createShiftingType: createShiftingType ?? this.createShiftingType,
      status: status ?? this.status,
    );
  }
}
