import 'package:common_extensions/common_extensions.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/company_response/logic/company_incident_response_form_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

base class CompanyIncidentResponseFormCubit extends BaseCubit<CompanyIncidentResponseFormState> {
  CompanyIncidentResponseFormCubit({
    required IncidentReportResponseData report,
    required AmazonRepository amazonRepository,
    required TaskRepository taskRepository,
    required LoadingHandler loadingHandler,
  }) : _amazonRepository = amazonRepository,
       _taskRepository = taskRepository,
       _loadingHandler = loadingHandler,
       super(CompanyIncidentResponseFormState(report: report)) {
    _initializeFromReport(report);
  }

  final AmazonRepository _amazonRepository;
  final TaskRepository _taskRepository;
  final LoadingHandler _loadingHandler;

  bool get isCompanyEditMode => isEditCompanyIncidentResponse(state.report);

  bool get isSiteEditMode => isEditSiteIncidentResponse(state.report);

  void _initializeFromReport(IncidentReportResponseData report) {
    final latestResponse = report.visibleCompanyResponses.isNotEmpty ? report.visibleCompanyResponses.first : null;
    final actionValue =
        IncidentActionStatus.fromValue(latestResponse?.action ?? report.companyStatus)?.value ??
        IncidentActionStatus.pending.value;

    emit(
      state.copyWith(
        action: ExtraInput.pure(actionValue),
        response: ExtraInput.pure(latestResponse?.response ?? '', 2),
        selectImageList: latestResponse?.document?.map((e) => e.fileUrl).toList() ?? [],
        taskDocuments: latestResponse?.document ?? [],
      ),
    );
  }

  void onActionChanged(String value) {
    emit(state.copyWith(action: ExtraInput.dirty(value, minLength: 1)));
  }

  void onResponseChanged(String value) {
    emit(state.copyWith(response: ExtraInput.dirty(value, minLength: 2)));
  }

  void removeFile(int index) {
    final photoList = List<dynamic>.from(state.selectImageList);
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
          UploadFileResponse(
            fileUrl: file.filename,
            path: file.filename,
            name: fileName,
            size: bytes?.length,
            type: 'document',
          ),
        );
      }
      emit(state.copyWith(uploadedDocuments: [...state.uploadedDocuments, ...responses]));
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  List<UploadFileResponse> _buildSubmitDocuments() {
    final documents = <UploadFileResponse>[];
    for (final item in state.selectImageList) {
      if (item is! String) continue;
      final doc = state.taskDocuments.firstWhereOrNull((element) => element.fileUrl == item);
      if (doc != null) {
        documents.add(
          UploadFileResponse(
            fileUrl: doc.fileUrl,
            path: doc.fileUrl,
            name: doc.name ?? doc.fileUrl?.split('/').last ?? '',
            size: doc.fileSize,
            type: doc.fileType,
          ),
        );
      }
    }
    documents.addAll(state.uploadedDocuments);
    return documents;
  }

  Future<void> submit({UserType? userType}) async {
    final isSiteUser = userType == UserType.siteSupervisor || userType == UserType.siteManagement;
    final isCompany = userType == UserType.company || userType == UserType.companyRole;
    final validatedState = state.copyWith(
      action: ExtraInput.dirty(state.action.value, minLength: 1),
      response: ExtraInput.dirty(state.response.value, minLength: 2),
    );
    emit(validatedState);
    if (validatedState.isNotValid) return;

    emit(validatedState.copyWith(status: const ProgressStatus.processing()));

    final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
    if (uploadList.isNotEmpty) {
      await uploadDocuments(uploadList);
    }

    try {
      bool? result = false;

      if (isSiteUser) {
        result = await processRequest(
          () => _taskRepository.addSiteIncidentResponse(
            incidentReportId: state.report.id ?? '',
            action: state.action.value,
            response: state.response.value.trim(),
            documents: _buildSubmitDocuments(),
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
      }

      if (isCompany) {
        result = await processRequest(
          () => _taskRepository.addCompanyIncidentResponse(
            incidentReportId: state.report.id ?? '',
            action: state.action.value,
            response: state.response.value.trim(),
            documents: _buildSubmitDocuments(),
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
      }

      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
        EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}

bool isEditCompanyIncidentResponse(IncidentReportResponseData data) {
  if ((data.companyResponse ?? []).isEmpty) return false;
  final normalized = ((data.companyResponse ?? []).last.action ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
  return normalized.isNotEmpty && normalized != 'pending';
}

bool isEditSiteIncidentResponse(IncidentReportResponseData data) {
  if ((data.siteResponse ?? []).isEmpty) return false;
  final normalized = ((data.siteResponse ?? []).last.action ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
  return normalized.isNotEmpty && normalized != 'pending';
}

List<String> companyIncidentActionLabels(AppLocalizations l10n, {required bool isEdit}) {
  if (isEdit) {
    return [l10n.incidentReportStatusUnderInvestigation, l10n.incidentReportStatusClose];
  }
  return [
    l10n.incidentReportStatusPending,
    l10n.incidentReportStatusUnderInvestigation,
    l10n.incidentReportStatusClose,
  ];
}

String companyIncidentActionApiValue(AppLocalizations l10n, String label) {
  if (label == l10n.incidentReportStatusPending) return IncidentActionStatus.pending.value;
  if (label == l10n.incidentReportStatusUnderInvestigation) return IncidentActionStatus.underInvestigation.value;
  if (label == l10n.incidentReportStatusClose) return IncidentActionStatus.close.value;
  return label;
}

String companyIncidentActionDisplayLabel(AppLocalizations l10n, String? action) {
  final status = IncidentActionStatus.fromValue(action);
  return switch (status) {
    IncidentActionStatus.pending => l10n.incidentReportStatusPending,
    IncidentActionStatus.underInvestigation => l10n.incidentReportStatusUnderInvestigation,
    IncidentActionStatus.close => l10n.incidentReportStatusClose,
    null => action ?? l10n.incidentReportStatusPending,
  };
}
