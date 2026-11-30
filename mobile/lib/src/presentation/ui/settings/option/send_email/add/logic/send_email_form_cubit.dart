import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/send_email_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/logic/send_email_form_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:vsc_quill_delta_to_html/vsc_quill_delta_to_html.dart';

base class SendEmailFormCubit extends BaseCubit<SendEmailFormState> {
  SendEmailFormCubit({
    required SendEmailRepository sendEmailRepository,
    required AmazonRepository amazonRepository,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required LoadingHandler loadingHandler,
  }) : _sendEmailRepository = sendEmailRepository,
       _amazonRepository = amazonRepository,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _loadingHandler = loadingHandler,
       super(SendEmailFormState()) {
    fetchRoles();
    for (final code in sendEmailLanguageCodes) {
      state.contents[code]!.quillController.changes.listen((_) => _onDescriptionChanged(code));
    }
  }

  final SendEmailRepository _sendEmailRepository;
  final AmazonRepository _amazonRepository;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final LoadingHandler _loadingHandler;

  void onTargetTypeChanged(SendTargetType targetType) {
    if (targetType == state.targetType) return;
    emit(state.copyWith(targetType: targetType, selectedSiteIds: const []));
    if (targetType == SendTargetType.siteManagement && state.sitesList.isEmpty && !state.sitesLoading) {
      fetchSites();
    }
    if (targetType == SendTargetType.siteSupervisor && state.supervisorsList.isEmpty && !state.supervisorsLoading) {
      fetchSupervisors();
    }
    if (targetType == SendTargetType.company && state.rolesList.isEmpty && !state.rolesLoading) {
      fetchRoles();
    }
    if (targetType == SendTargetType.guard && state.guardsList.isEmpty && !state.guardsLoading) {
      fetchGuards();
    }
  }

  Future<void> fetchRoles() async {
    emit(state.copyWith(rolesLoading: true));
    try {
      final result = await processRequest(_sendEmailRepository.getSendEmailRoles);
      emit(state.copyWith(rolesLoading: false, rolesList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(rolesLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> fetchSites() async {
    emit(state.copyWith(sitesLoading: true));
    try {
      final result = await processRequest(_sendEmailRepository.getSendEmailSites);
      emit(state.copyWith(sitesLoading: false, sitesList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(sitesLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> fetchSupervisors() async {
    emit(state.copyWith(supervisorsLoading: true));
    try {
      final result = await processRequest(() => _siteSupervisorRepository.fetchList(page: 0));
      emit(state.copyWith(supervisorsLoading: false, supervisorsList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(supervisorsLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> fetchGuards() async {
    emit(state.copyWith(guardsLoading: true));
    try {
      final result = await processRequest(() => _guardRepository.getGuardList(page: 0));
      emit(state.copyWith(guardsLoading: false, guardsList: result ?? const []));
    } catch (error, stackTrace) {
      emit(state.copyWith(guardsLoading: false));
      handleError(error, stackTrace);
    }
  }

  void onRolesChanged(List<String> roleIds) => emit(state.copyWith(selectedRoleIds: roleIds));

  void onSitesChanged(List<String> siteIds) => emit(state.copyWith(selectedSiteIds: siteIds));

  void onGuardsChanged(List<String> guardIds) => emit(state.copyWith(selectedGuardIds: guardIds));

  void onSubjectChanged(String languageCode, String value) {
    final contents = Map<String, EmailLanguageContentInput>.from(state.contents);
    final current = contents[languageCode]!;
    contents[languageCode] = current.copyWith(
      subject: ExtraInput.dirty(value, atleastOneLetter: true, minLength: 5, maxLength: 150),
    );
    emit(state.copyWith(contents: contents));
  }

  void _onDescriptionChanged(String languageCode) {
    final contents = Map<String, EmailLanguageContentInput>.from(state.contents);
    final current = contents[languageCode]!;
    final plainText = current.quillController.document.toPlainText().trim();
    contents[languageCode] = current.copyWith(
      description: ExtraInput.dirty(plainText, atleastOneLetter: true, minLength: 10, maxLength: 5000),
    );
    emit(state.copyWith(contents: contents));
  }

  void removeFile(int index) {
    final list = List<dynamic>.from(state.selectImageList)..removeAt(index);
    emit(state.copyWith(selectImageList: list));
  }

  void addToFiles(List<dynamic> paths) {
    emit(state.copyWith(selectImageList: List<dynamic>.from(state.selectImageList)..addAll(paths)));
  }

  void setDocumentsProcessing(bool isProcessing) {
    emit(state.copyWith(isDocumentsProcessing: isProcessing));
  }

  Future<void> processPickedDocuments(List<dynamic> files) async {
    if (files.isEmpty) return;
    addToFiles(files);
    await Future<void>.delayed(Duration.zero);
  }

  Future<List<UploadFileResponse>> _uploadAttachments(List<dynamic> paths) async {
    final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
    final result = await processRequest(
      () => _amazonRepository.uploadUserFilesToS3(files: xFiles, folderType: 'send-email'),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    );
    if (result == null) throw Exception('Failed to upload attachments');

    final responses = <UploadFileResponse>[];
    for (final file in result) {
      final bytes = await file.xFile?.readAsBytes();
      final fileName = path.basename(file.xFile!.name);
      responses.add(
        UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: file.type ?? 'document'),
      );
    }
    return responses;
  }

  List<String> _resolveRoleCodes() {
    return state.rolesList
        .where((role) => state.selectedRoleIds.contains(role.id))
        .map((role) => role.roleCode ?? role.id)
        .toList();
  }

  Future<void> submit() async {
    if (!state.isValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final attachmentFiles = state.selectImageList;
      final uploadedResponses = attachmentFiles.isEmpty
          ? <UploadFileResponse>[]
          : await _uploadAttachments(attachmentFiles);
      final attachments = uploadedResponses
          .map(
            (file) => SendEmailAttachmentRequest(
              path: file.path ?? file.fileUrl ?? '',
              fileName: file.name,
              mimeType: file.type,
              size: file.size,
            ),
          )
          .toList();

      final contentsPayload = <String, SendEmailContentData>{};
      for (final code in sendEmailLanguageCodes) {
        final content = state.contents[code]!;
        final deltaJson = content.quillController.document.toDelta().toJson();
        final converter = QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail());
        contentsPayload[code] = SendEmailContentData(
          subject: content.subject.value.trim(),
          description: converter.convert(),
        );
      }

      final request = SendEmailRequest(
        targetType: state.targetType.value,
        roleIds: state.targetType == SendTargetType.company ? _resolveRoleCodes() : null,
        siteIds: state.targetType.usesSiteIds ? state.selectedSiteIds : null,
        guardIds: state.targetType == SendTargetType.guard ? state.selectedGuardIds : null,
        contents: contentsPayload,
        attachments: attachments,
      );
      final result =
          await processRequest(
            () => _sendEmailRepository.sendEmail(request),
            loadingHandler: _loadingHandler.handleLoading,
            throwOnError: true,
          ) ??
          false;
      if (result) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(status: const ProgressStatus.initial()));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    for (final content in state.contents.values) {
      content.quillController.dispose();
    }
    return super.close();
  }
}
