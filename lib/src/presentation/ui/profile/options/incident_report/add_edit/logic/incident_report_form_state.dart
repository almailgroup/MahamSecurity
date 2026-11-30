import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class IncidentReportFormState extends Equatable with FormzMixin {
  const IncidentReportFormState({
    this.args,
    this.incidentTypeId = const ExtraInput.pure('', 1),
    this.incidentTypes = const [],
    this.isIncidentTypesLoading = false,
    this.incidentTypesLoadFailed = false,
    this.requiresSite = false,
    this.sites = const [],
    this.isSitesLoading = false,
    this.siteId = const ExtraInput.pure('', 1),
    this.subject = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    required this.incidentDate,
    this.status = const ProgressStatus.initial(),
    this.taskDocuments = const [],
    this.selectImageList = const [],
    this.removeSelectImageList = const [],
    this.uploadedDocuments = const [],
    this.address,
    this.latitude,
    this.longitude,
    this.locationLoading = false,
    this.locationPermissionDenied = false,
  });

  final IncidentReportResponseData? args;
  final ExtraInput incidentTypeId;
  final List<IncidentTypeModel> incidentTypes;
  final bool isIncidentTypesLoading;
  final bool incidentTypesLoadFailed;
  final bool requiresSite;
  final List<SiteData> sites;
  final bool isSitesLoading;
  final ExtraInput siteId;
  final ExtraInput subject;
  final ExtraInput description;
  final DateTime incidentDate;
  final ProgressStatus<bool> status;
  final List<dynamic> selectImageList;
  final List<dynamic> removeSelectImageList;
  final List<DocumentResponseModel> taskDocuments;
  final List<UploadFileResponse> uploadedDocuments;
  final Address? address;
  final String? latitude;
  final String? longitude;
  final bool locationLoading;
  final bool locationPermissionDenied;

  bool get isEdit => args?.id != null;

  IncidentTypeModel? get selectedIncidentType {
    final selectedId = incidentTypeId.value.trim();
    if (selectedId.isEmpty) return null;
    for (final type in incidentTypes) {
      if (type.id == selectedId) return type;
    }
    return null;
  }

  SiteData? get selectedSite {
    final selectedId = siteId.value.trim();
    if (selectedId.isEmpty) return null;
    for (final site in sites) {
      if (site.id == selectedId) return site;
    }
    return null;
  }

  @override
  List<Object?> get props => [
    args,
    incidentTypeId,
    incidentTypes,
    isIncidentTypesLoading,
    incidentTypesLoadFailed,
    requiresSite,
    sites,
    isSitesLoading,
    siteId,
    subject,
    description,
    incidentDate,
    status,
    selectImageList,
    removeSelectImageList,
    taskDocuments,
    uploadedDocuments,
    address,
    latitude,
    longitude,
    locationLoading,
    locationPermissionDenied,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    incidentTypeId,
    subject,
    description,
    if (requiresSite) siteId,
  ];

  IncidentReportFormState copyWith({
    IncidentReportResponseData? args,
    ExtraInput? incidentTypeId,
    List<IncidentTypeModel>? incidentTypes,
    bool? isIncidentTypesLoading,
    bool? incidentTypesLoadFailed,
    bool? requiresSite,
    List<SiteData>? sites,
    bool? isSitesLoading,
    ExtraInput? siteId,
    ExtraInput? subject,
    ExtraInput? description,
    DateTime? incidentDate,
    ProgressStatus<bool>? status,
    List<dynamic>? selectImageList,
    List<dynamic>? removeSelectImageList,
    List<DocumentResponseModel>? taskDocuments,
    List<UploadFileResponse>? uploadedDocuments,
    Address? address,
    String? latitude,
    String? longitude,
    bool? locationLoading,
    bool? locationPermissionDenied,
  }) {
    return IncidentReportFormState(
      args: args ?? this.args,
      incidentTypeId: incidentTypeId ?? this.incidentTypeId,
      incidentTypes: incidentTypes ?? this.incidentTypes,
      isIncidentTypesLoading: isIncidentTypesLoading ?? this.isIncidentTypesLoading,
      incidentTypesLoadFailed: incidentTypesLoadFailed ?? this.incidentTypesLoadFailed,
      requiresSite: requiresSite ?? this.requiresSite,
      sites: sites ?? this.sites,
      isSitesLoading: isSitesLoading ?? this.isSitesLoading,
      siteId: siteId ?? this.siteId,
      subject: subject ?? this.subject,
      description: description ?? this.description,
      incidentDate: incidentDate ?? this.incidentDate,
      status: status ?? this.status,
      selectImageList: selectImageList ?? this.selectImageList,
      removeSelectImageList: removeSelectImageList ?? this.removeSelectImageList,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      uploadedDocuments: uploadedDocuments ?? this.uploadedDocuments,
      address: address ?? this.address,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      locationLoading: locationLoading ?? this.locationLoading,
      locationPermissionDenied: locationPermissionDenied ?? this.locationPermissionDenied,
    );
  }
}
