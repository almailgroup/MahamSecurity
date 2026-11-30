import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/add_edit/logic/incident_report_form_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:timezone/data/latest.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

base class IncidentReportFormCubit extends BaseCubit<IncidentReportFormState> {
  IncidentReportFormCubit({
    IncidentReportResponseData? args,
    required AmazonRepository amazonRepository,
    required TaskRepository taskRepository,
    required CompanyRepository companyRepository,
    required LoadingHandler loadingHandler,
    bool requiresSite = false,
  }) : _amazonRepository = amazonRepository,
       _taskRepository = taskRepository,
       _companyRepository = companyRepository,
       _loadingHandler = loadingHandler,
       super(
         IncidentReportFormState(
           args: args,
           requiresSite: requiresSite,
           incidentTypeId: ExtraInput.pure(args?.incidentType?.id ?? '', 1),
           siteId: ExtraInput.pure(args?.siteId?.id ?? '', 1),
           incidentDate: args?.incidentDate ?? args?.createdAt ?? DateTime.now().toUtc(),
         ),
       ) {
    if (args != null) {
      _initializeFromArgs(args);
    }
    loadIncidentTypes();
    if (requiresSite) loadAssignedSites();
  }

  final AmazonRepository _amazonRepository;
  final TaskRepository _taskRepository;
  final CompanyRepository _companyRepository;
  final LoadingHandler _loadingHandler;

  void _initializeFromArgs(IncidentReportResponseData args) {
    emit(
      state.copyWith(
        subject: ExtraInput.pure(args.subject ?? ''),
        description: ExtraInput.pure(args.description ?? ''),
        incidentDate: args.incidentDate ?? args.createdAt ?? DateTime.now().toUtc(),
        incidentTypeId: ExtraInput.pure(args.incidentType?.id ?? '', 1),
        siteId: ExtraInput.pure(args.siteId?.id ?? '', 1),
        selectImageList: args.document?.map((e) => e.fileUrl).toList() ?? [],
        taskDocuments: args.document ?? [],
        address: args.address,
        latitude: args.resolvedLatitude,
        longitude: args.resolvedLongitude,
      ),
    );
  }

  Future<void> loadIncidentTypes() async {
    emit(state.copyWith(isIncidentTypesLoading: true, incidentTypesLoadFailed: false));
    final result = await processRequest(_taskRepository.getActiveIncidentTypes);
    if (isClosed) return;
    var types = List<IncidentTypeModel>.from(result ?? const []);
    final selected = state.args?.incidentType;
    if (selected != null && selected.id.isNotEmpty && !types.any((type) => type.id == selected.id)) {
      types.add(selected);
    }
    emit(state.copyWith(incidentTypes: types, isIncidentTypesLoading: false, incidentTypesLoadFailed: result == null));
  }

  Future<void> loadAssignedSites() async {
    emit(state.copyWith(isSitesLoading: true));
    final result = await processRequest(() => _companyRepository.getSiteList(page: 0, limit: 0));
    if (isClosed) return;
    final sites = List<SiteData>.from(result ?? const []);
    final selectedId = state.siteId.value.trim();
    final selectedIsAssigned = selectedId.isNotEmpty && sites.any((site) => site.id == selectedId);
    final siteId = selectedIsAssigned ? state.siteId : ExtraInput.pure(sites.length == 1 ? sites.first.id : '', 1);
    emit(state.copyWith(sites: sites, isSitesLoading: false, siteId: siteId));
  }

  void onSiteChanged(SiteData? site) {
    emit(state.copyWith(siteId: ExtraInput.dirty(site?.id ?? '', minLength: 1)));
  }

  void onIncidentTypeChanged(IncidentTypeModel? type) {
    emit(state.copyWith(incidentTypeId: ExtraInput.dirty(type?.id ?? '', minLength: 1)));
  }

  void onSubjectChanged(String value) {
    emit(state.copyWith(subject: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onIncidentDateChanged({required DateTime date, required TimeOfDay time, required String timeZone}) {
    final selected = _incidentInstant(
      year: date.year,
      month: date.month,
      day: date.day,
      hour: time.hour,
      minute: time.minute,
      timeZone: timeZone,
    );
    final now = _companyNow(timeZone);
    emit(state.copyWith(incidentDate: (selected.isAfter(now) ? now : selected).toUtc()));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value, atleastOneLetter: true, maxLength: 500, minLength: 10)));
  }

  void removeFile(int index) {
    final photoList = List<dynamic>.from(state.selectImageList);
    if (photoList[index] is String) {
      final removeList = List<dynamic>.from(state.removeSelectImageList);
      removeList.add(photoList[index]);
      emit(state.copyWith(removeSelectImageList: removeList.cast<String>()));
    }
    photoList.removeAt(index);
    emit(state.copyWith(selectImageList: photoList));
  }

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  void onLocationPermissionDenied() {
    emit(state.copyWith(locationLoading: false, locationPermissionDenied: true));
  }

  Future<void> fetchCurrentLocation() async {
    emit(state.copyWith(locationLoading: true, locationPermissionDenied: false));
    try {
      final addressData = await getCurrentLocationData();
      final coordinates = addressData.coordinates;
      final lat = coordinates != null && coordinates.isNotEmpty ? coordinates[0] : null;
      final lng = coordinates != null && coordinates.length > 1 ? coordinates[1] : null;
      emit(
        state.copyWith(
          locationLoading: false,
          address: addressData.copyWith(displayAddress: addressData.fullAddress),
          latitude: lat?.toString() ?? '',
          longitude: lng?.toString() ?? '',
        ),
      );
    } catch (error, stackTrace) {
      emit(state.copyWith(locationLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> uploadDocuments(List<dynamic> paths) async {
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      final responses = <UploadFileResponse>[];
      for (final file in result!) {
        final bytes = await file.xFile?.readAsBytes();
        final fileName = path.basename(file.xFile!.name);
        responses.add(
          UploadFileResponse(fileUrl: file.filename!, name: fileName, size: bytes?.length, type: 'document'),
        );
      }
      emit(state.copyWith(uploadedDocuments: [...state.uploadedDocuments, ...responses]));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void removeImagesIdListUpdate() {
    final removeSelectedIds = state.taskDocuments
        .where((doc) => state.removeSelectImageList.contains(doc.fileUrl))
        .map((doc) => doc.id)
        .toList();
    emit(state.copyWith(removeSelectImageList: removeSelectedIds));
  }

  Future<void> submit() async {
    final validatedState = state.copyWith(
      incidentTypeId: ExtraInput.dirty(state.incidentTypeId.value, minLength: 1),
      description: ExtraInput.dirty(state.description.value, atleastOneLetter: true, maxLength: 500, minLength: 10),
      siteId: state.requiresSite ? ExtraInput.dirty(state.siteId.value, minLength: 1) : state.siteId,
    );
    emit(validatedState);
    if (validatedState.isNotValid) return;

    emit(validatedState.copyWith(status: const ProgressStatus.processing()));

    final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
    if (uploadList.isNotEmpty) {
      await uploadDocuments(uploadList);
    }
    if (state.removeSelectImageList.isNotEmpty) {
      removeImagesIdListUpdate();
    }

    try {
      final documents = state.uploadedDocuments;
      final incidentTypeId = state.incidentTypeId.value.trim();
      final siteId = state.requiresSite ? state.siteId.value.trim() : null;
      final bool result;
      if (state.isEdit) {
        result =
            await processRequest(
              () => _taskRepository.updateIncidentReport(
                incidentReportId: state.args!.id!,
                subject: state.subject.value.trim(),
                description: state.description.value.trim(),
                incidentTypeId: incidentTypeId,
                incidentDate: state.incidentDate,
                documents: documents,
                removeDocument: state.removeSelectImageList,
                address: state.address,
                latitude: state.latitude,
                longitude: state.longitude,
                siteId: siteId,
              ),
              loadingHandler: _loadingHandler.handleLoading,
            ) ??
            false;
      } else {
        result =
            await processRequest(
              () => _taskRepository.addIncidentReport(
                subject: state.subject.value.trim(),
                description: state.description.value.trim(),
                incidentTypeId: incidentTypeId,
                incidentDate: state.incidentDate,
                documents: documents,
                address: state.address,
                latitude: state.latitude,
                longitude: state.longitude,
                siteId: siteId,
              ),
              loadingHandler: _loadingHandler.handleLoading,
            ) ??
            false;
      }
      if (result) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}

bool _timeZonesReady = false;

tz.Location _incidentLocation(String timeZone) {
  if (!_timeZonesReady) {
    tzdata.initializeTimeZones();
    _timeZonesReady = true;
  }
  final normalized = timeZone == 'Asia/Calcutta' ? 'Asia/Kolkata' : timeZone.trim();
  try {
    return tz.getLocation(normalized.isEmpty ? 'UTC' : normalized);
  } catch (_) {
    return tz.getLocation('UTC');
  }
}

tz.TZDateTime _incidentInstant({
  required int year,
  required int month,
  required int day,
  required int hour,
  required int minute,
  required String timeZone,
}) {
  return tz.TZDateTime(_incidentLocation(timeZone), year, month, day, hour, minute);
}

tz.TZDateTime _companyNow(String timeZone) {
  return tz.TZDateTime.now(_incidentLocation(timeZone));
}
